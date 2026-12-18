"""
Build the files for a GitHub data release in release/<date>/ (git-ignored).

    pip install pyarrow            # the only dependency beyond the standard library
    python3 scripts/build-release.py
    gh release create v<date> release/<date>/* --title "Data snapshot <date>" --notes-file release/<date>/NOTES.md

What it makes
  tasmac-open-data-csv.zip        every open-data table as CSV, with README, datapackage.json and LICENSE
  tasmac-open-data-parquet.zip    the same tables as Parquet
  tasmac-stock-readings-parquet.zip
                                  every stock reading since 5 Aug 2026: one row each time a shop's count of a
                                  bottling changed (stock_event), each shop's totals at every sweep (shop_report)
                                  and the sweeps themselves (snapshot). Monthly Parquet files.
  tasmac-ledger-sqlite.zip        the SQLite database without the raw readings above (they are in Parquet)
                                  and without the Telegram bot's tables, which hold private chats
  sales_by_day_district_sku.csv.gz, sales_by_day_shop.csv.gz
  tasmac-*.pdf                    the original TASMAC price lists and the population report
  poster-*.pdf                    the posters, English and Tamil
  SHA256SUMS.txt

Telegram bot tables (bot_*) are never exported.
"""
import csv
import datetime as dt
import gzip
import hashlib
import importlib.util
import io
import json
import re
import shutil
import sqlite3
import sys
import zipfile
from pathlib import Path

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "data" / "tasmac.db"
TODAY = dt.date.today().isoformat()
OUT = ROOT / "release" / TODAY
PRIVATE = re.compile(r"^(bot_|sqlite_)")
RAW = {"stock_event", "shop_report"}  # in Parquet, left out of the SQLite file
PDFS = {
    "Retail_Prices.pdf": "tasmac-mrp-2017-10-13.pdf",
    "MRP POSTER TAMIL&ENG 07.05.2020.pdf": "tasmac-mrp-poster-2020-05-07.pdf",
    "mrp_english_tamil_25_05_2023.pdf": "tasmac-mrp-2023-05-25.pdf",
    "mrp_english_tamil_2024-02-01.pdf": "tasmac-mrp-2024-02-01.pdf",
    "mrp_english_tamil_2025-12-16.pdf": "tasmac-mrp-2025-12-16.pdf",
    "mrp_ifl_25_05_2023.pdf": "tasmac-ifl-mrp-2023-05-25.pdf",
    "mrp_ifl_19_07_2023.pdf": "tasmac-ifl-mrp-2023-07-19.pdf",
    "mrp_ifl_price_2025-04-01.pdf": "tasmac-ifl-mrp-2025-04-01.pdf",
    "mrp_ifl_price_2026-05-08.pdf": "tasmac-ifl-mrp-2026-05-08.pdf",
    "mrp_proster_ifl-1.pdf": "tasmac-ifl-mrp-poster.pdf",
    "FULL_REPORT_WITH_FINAL_TABLES-1.pdf": "population-projections-technical-group-2020.pdf",
}
TS = re.compile(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$")
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")

spec = importlib.util.spec_from_file_location("export", ROOT / "scripts" / "export-open-data.py")
export = importlib.util.module_from_spec(spec)
spec.loader.exec_module(export)


def ro():
    return sqlite3.connect(f"file:{DB}?mode=ro", uri=True)


# ─────────────────────────── Parquet ───────────────────────────

def arrow_type(values):
    for v in values:
        if v is None:
            continue
        if isinstance(v, bool) or isinstance(v, int):
            return pa.int64()
        if isinstance(v, float):
            return pa.float64()
        return pa.string()
    return pa.string()


def write_parquet(cur, path, batch=100_000):
    """Stream a cursor into Parquet (zstd). Text columns that hold only IST timestamps or dates in the first
    batch become timestamp or date columns; everything else keeps the SQLite value."""
    names = [d[0] for d in cur.description]
    writer = types = kinds = None
    n = 0
    while True:
        rows = cur.fetchmany(batch)
        if not rows:
            break
        cols = list(zip(*rows))
        if types is None:
            types = [arrow_type(c) for c in cols]
            kinds = []
            for t, c in zip(types, cols):
                vals = [v for v in c if v is not None]
                kinds.append("ts" if t == pa.string() and vals and all(isinstance(v, str) and TS.fullmatch(v) for v in vals)
                             else "date" if t == pa.string() and vals and all(isinstance(v, str) and DAY.fullmatch(v) for v in vals)
                             else None)
        arrays = []
        for t, k, c in zip(types, kinds, cols):
            if t == pa.string():
                a = pa.array([None if v is None else str(v) for v in c], type=pa.string())
                if k == "ts":
                    a = pc.strptime(a, format="%Y-%m-%d %H:%M:%S", unit="s")
                elif k == "date":
                    a = pc.cast(pc.strptime(a, format="%Y-%m-%d", unit="s"), pa.date32())
            else:
                a = pa.array(c, type=t)
            arrays.append(a)
        table = pa.table(arrays, names=names)
        if writer is None:
            writer = pq.ParquetWriter(path, table.schema, compression="zstd", compression_level=9)
        writer.write_table(table)
        n += len(rows)
    if writer is None:  # no rows: still write the header
        pq.write_table(pa.table({k: pa.array([], pa.string()) for k in names}), path, compression="zstd")
    else:
        writer.close()
    return n


# ─────────────────────────── datapackage.json ───────────────────────────

DESCRIBE = {
    "catalogue/skus": "One row per bottling (a brand in one size), with its current MRP and maker",
    "catalogue/suppliers": "Distilleries, breweries and importers",
    "prices/mrp_history": "Every price of every bottling with the dates it held, from TASMAC price lists since 2012 and the live feed",
    "prices/tasmac_index_monthly": "The TASMAC price index, monthly, 10 Sep 2012 = 100, with Tamil Nadu CPI rebased to it",
    "shops/shops": "One row per shop with district, taluk, address and location",
    "shops/closures": "Shops closed by government order",
    "shops/offices": "TASMAC offices",
    "shops/districts": "Districts and their IDs",
    "shops/taluks": "Taluks and their IDs",
    "sales/daily_summary": "Statewide sales per trading day",
    "sales/daily_state": "Statewide sales per trading day and drink",
    "sales/daily_district": "Sales per trading day, district and drink",
    "sales/hourly_district": "Sales per trading day, district and hour of the shop report",
    "sales/daily_sku_state": "Statewide sales per trading day and bottling",
    "sales/sales_by_day_district_sku": "Sales per trading day, district and bottling, with bottles received and shops",
    "sales/sales_by_day_shop": "Sales per trading day and shop",
}


def field_type(values):
    vals = [v for v in values if v not in (None, "")]
    if not vals:
        return "string"
    if all(re.fullmatch(r"-?\d+", v) for v in vals):
        return "integer"
    if all(re.fullmatch(r"-?\d+(\.\d+)?([eE]-?\d+)?", v) for v in vals):
        return "number"
    if all(DAY.fullmatch(v) for v in vals):
        return "date"
    if all(TS.fullmatch(v) for v in vals):
        return "datetime"
    return "string"


def csv_resource(name, path_in_zip, text_head):
    rows = list(csv.reader(io.StringIO(text_head)))
    header, sample = rows[0], rows[1:2000]
    cols = list(zip(*sample)) if sample else [[] for _ in header]
    fields = []
    for h, c in zip(header, cols):
        t = field_type(c)
        f = {"name": h, "type": t}
        if t == "datetime":
            f["format"] = "%Y-%m-%d %H:%M:%S"
            f["description"] = "India Standard Time"
        fields.append(f)
    return {
        "name": name.split("/")[-1].replace("_", "-"),
        "path": path_in_zip,
        "title": name.split("/")[-1].replace("_", " "),
        "description": DESCRIBE.get(name, ""),
        "format": "csv",
        "mediatype": "text/csv",
        "encoding": "utf-8",
        "schema": {"fields": fields},
    }


# ─────────────────────────── build ───────────────────────────

def main():
    # --parts=open,raw,sqlite,files picks steps (default all); a partial run keeps what is already in release/<date>/
    arg = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--parts=")), "open,raw,sqlite,files")
    parts = set(arg.split(","))
    if parts >= {"open", "raw", "sqlite", "files"} and OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True, exist_ok=True)
    if "open" in parts:
        print("refreshing opendata/ and the large CSVs")
        export.main()

    tables = {}  # name -> (sql) for the open data
    for rel, sql in export.SMALL.items():
        tables[rel[:-4]] = sql
    for rel, sql in export.LARGE.items():
        tables["sales/" + rel[:-7]] = sql

    c = ro()
    readme = (ROOT / "opendata" / "README.md").read_text(encoding="utf-8")
    licence = (ROOT / "LICENSE").read_text(encoding="utf-8")

    if "open" in parts:
        open_data(c, tables, readme, licence)
    if "raw" in parts:
        raw_readings(c)
    if "sqlite" in parts:
        sqlite_file(c)
    if "files" in parts:
        other_files()
    sums()


def open_data(c, tables, readme, licence):
    # CSV zip
    print("CSV zip")
    resources = []
    with zipfile.ZipFile(OUT / "tasmac-open-data-csv.zip", "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for name in tables:
            small = ROOT / "opendata" / f"{name}.csv"
            src = small if small.exists() else export.BIG / f"{name.split('/')[-1]}.csv.gz"
            arc = f"tasmac-open-data/{name}.csv"
            with (open(src, "rb") if src.suffix == ".csv" else gzip.open(src, "rb")) as fh, z.open(arc, "w", force_zip64=True) as out:
                head = fh.read(400_000)
                out.write(head)
                shutil.copyfileobj(fh, out, 1 << 20)
            text = head.decode("utf-8", "replace").rsplit("\n", 1)[0]
            resources.append(csv_resource(name, f"{name}.csv", text))
        pkg = {
            "profile": "tabular-data-package",
            "name": "tasmac-ledger",
            "title": "TASMAC Ledger open data",
            "description": "Stock, prices and sales of TASMAC, Tamil Nadu's state liquor retailer. Money in rupees at MRP. Sales are worked out from falling stock read every 20 minutes, so they are a floor; a trading day runs 11 am to 11 am.",
            "homepage": "https://tasmac.reclaimchennai.city",
            "version": TODAY,
            "created": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
            "licenses": [{"name": "MIT", "path": "https://opensource.org/licenses/MIT", "title": "MIT License"}],
            "sources": [{"title": "TASMAC public stock feed and TASMAC MRP lists", "path": "https://tasmac.reclaimchennai.city/method"}],
            "contributors": [{"title": "Reclaim Chennai", "path": "https://github.com/reclaimchennai", "role": "author"}],
            "resources": resources,
        }
        z.writestr("tasmac-open-data/datapackage.json", json.dumps(pkg, indent=2, ensure_ascii=False))
        z.writestr("tasmac-open-data/README.md", readme)
        z.writestr("tasmac-open-data/LICENSE", licence)

    # Parquet zip (straight from SQL, so the types are right)
    print("Parquet zip")
    tmp = OUT / "_parquet"
    tmp.mkdir()
    with zipfile.ZipFile(OUT / "tasmac-open-data-parquet.zip", "w", zipfile.ZIP_STORED) as z:
        for name, sql in tables.items():
            p = tmp / (name.replace("/", "__") + ".parquet")
            n = write_parquet(c.execute(sql), p)
            z.write(p, f"tasmac-open-data/{name}.parquet")
            print(f"  {name}.parquet {n:,} rows")
            p.unlink()
        z.writestr("tasmac-open-data/README.md", readme)
        z.writestr("tasmac-open-data/LICENSE", licence)



# Raw months before meta raw_from_day were moved off the live database to SVR by
# scripts/archive-raw.py, as the same files this writes. They are copied from there.
RAW_ARCHIVE = Path.home() / "svr" / "projects" / "tasmac" / "raw-archive"


def raw_readings(c):
    row = c.execute("SELECT value FROM meta WHERE key = 'raw_from_day'").fetchone()
    archived_before = row[0][:7] if row else "0000-00"
    tmp = OUT / "_parquet"
    tmp.mkdir(exist_ok=True)
    print("raw readings")
    months = [r[0] for r in c.execute("SELECT DISTINCT substr(started_at, 1, 7) FROM snapshot ORDER BY 1")]
    with zipfile.ZipFile(OUT / "tasmac-stock-readings-parquet.zip", "w", zipfile.ZIP_STORED) as z:
        p = tmp / "snapshots.parquet"
        write_parquet(c.execute("SELECT * FROM snapshot ORDER BY snapshot_id"), p)
        z.write(p, "tasmac-stock-readings/snapshots.parquet")
        p.unlink()
        for m in months:
            lo, hi = c.execute("SELECT MIN(snapshot_id), MAX(snapshot_id) FROM snapshot WHERE substr(started_at, 1, 7) = ?", (m,)).fetchone()
            for table, order in (("stock_event", "event_id"), ("shop_report", "snapshot_id, shop_no")):
                if m < archived_before:
                    src = RAW_ARCHIVE / table / f"{table}_{m}.parquet"
                    if not src.exists():
                        sys.exit(f"{src} is missing: is ~/svr mounted? Archived months come only from there.")
                    z.write(src, f"tasmac-stock-readings/{table}/{table}_{m}.parquet")
                    print(f"  {table}_{m}.parquet from the SVR archive, {src.stat().st_size / 1e6:.0f} MB")
                    continue
                p = tmp / f"{table}_{m}.parquet"
                n = write_parquet(
                    c.execute(f"SELECT * FROM {table} WHERE snapshot_id BETWEEN ? AND ? ORDER BY {order}", (lo, hi)),
                    p)
                z.write(p, f"tasmac-stock-readings/{table}/{table}_{m}.parquet")
                print(f"  {table}_{m}.parquet {n:,} rows, {p.stat().st_size / 1e6:.0f} MB")
                p.unlink()
        z.writestr("tasmac-stock-readings/README.md", RAW_README)
    tmp.rmdir()


def sqlite_file(c):
    print("SQLite")
    dbp = OUT / "tasmac-ledger.sqlite"
    out = sqlite3.connect(dbp)
    out.execute("ATTACH DATABASE ? AS src", (f"file:{DB}?mode=ro",))
    keep = [n for (n,) in c.execute("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name") if not PRIVATE.match(n) and n not in RAW]
    for (sql,) in c.execute("SELECT sql FROM sqlite_master WHERE type = 'table' AND name IN (%s)" % ",".join("?" * len(keep)), keep):
        out.execute(sql)
    for t in keep:
        out.execute(f'INSERT INTO main."{t}" SELECT * FROM src."{t}"')
    out.commit()
    for (sql,) in c.execute("SELECT sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL AND tbl_name IN (%s)" % ",".join("?" * len(keep)), keep):
        out.execute(sql)
    for (name, sql) in c.execute("SELECT name, sql FROM sqlite_master WHERE type = 'view'"):
        try:
            out.execute(sql)
        except sqlite3.Error as e:
            print(f"  view {name} skipped: {e}")
    out.commit()
    out.execute("DETACH DATABASE src")
    out.execute("VACUUM")
    out.close()
    with zipfile.ZipFile(OUT / "tasmac-ledger-sqlite.zip", "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        z.write(dbp, "tasmac-ledger.sqlite")
        z.writestr("README.md", SQLITE_README)
    print(f"  {dbp.stat().st_size / 1e6:.0f} MB, tables: {', '.join(keep)}")
    dbp.unlink()


def other_files():
    for f in export.BIG.glob("*.csv.gz"):
        shutil.copy2(f, OUT / f.name)
    for src, name in PDFS.items():
        if (ROOT / src).exists():
            shutil.copy2(ROOT / src, OUT / name)
    for f in sorted((ROOT / "data" / "posters").glob("*.pdf")):
        shutil.copy2(f, OUT / f"poster-{f.name}")


def sums():
    with open(OUT / "SHA256SUMS.txt", "w") as fh:
        for f in sorted(OUT.iterdir()):
            if f.name in ("SHA256SUMS.txt", "NOTES.md"):
                continue
            h = hashlib.sha256()
            with open(f, "rb") as r:
                for chunk in iter(lambda: r.read(1 << 20), b""):
                    h.update(chunk)
            fh.write(f"{h.hexdigest()}  {f.name}\n")
    for f in sorted(OUT.iterdir()):
        print(f"{f.stat().st_size / 1e6:10.1f} MB  {f.name}")


RAW_README = """# TASMAC stock readings

Every reading of TASMAC's public stock feed kept by TASMAC Ledger since 5 Aug 2026. The feed is read in a
sweep every 20 minutes. Times are India Standard Time.

| File | One row per |
| --- | --- |
| `snapshots.parquet` | Sweep, with when it ran, shops and lines seen, and whether it finished (`status` ok, partial or failed) |
| `stock_event/stock_event_YYYY-MM.parquet` | Change in one shop's count of one bottling. `qty` is the new count, `prev_qty` the one before and `delta` the change. A fall is a sale, a rise is a delivery. `reported_at` is the shop's own report time, `observed_at` when the sweep read it. The first reading of each shop and bottling has no `prev_qty` |
| `shop_report/shop_report_YYYY-MM.parquet` | Shop at each sweep: bottlings in stock, bottles and their value at MRP in paise |

Join `sku_id` to `catalogue/skus` and `shop_no` to `shops/shops` in the open data. With DuckDB

    SELECT date_trunc('day', observed_at) AS day, -SUM(delta) AS bottles_sold
    FROM 'tasmac-stock-readings/stock_event/*.parquet' WHERE delta < 0 GROUP BY 1 ORDER BY 1;

Daily sales in the open data are built from these rows with an 11 am to 11 am trading day and a few
corrections described at https://tasmac.reclaimchennai.city/method.
"""

SQLITE_README = """# TASMAC Ledger database

The SQLite database behind https://tasmac.reclaimchennai.city, without two things. The raw readings
(stock_event and shop_report) are in tasmac-stock-readings-parquet.zip instead, and the Telegram bot's tables are
left out because they hold private chats. The layout is in src/lib/schema.sql in the repository. Money columns
ending in _paise are in paise (100 paise = 1 rupee). Times are India Standard Time.

    sqlite3 tasmac-ledger.sqlite "SELECT day, SUM(units), SUM(revenue_paise)/1e9 AS crore FROM fact_sales GROUP BY day"
"""

if __name__ == "__main__":
    main()
