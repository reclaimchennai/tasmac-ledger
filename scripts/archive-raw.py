#!/usr/bin/env python3
"""Archive old raw readings (stock_event, shop_report) as monthly Parquet, for SVR.

The raw change log is most of tasmac.db and grows about 0.17 GB a day, while the site
only reads its last 30 days; everything older lives on in the fact and rollup tables.
This writes whole snapshot months before --before as the same Parquet files the release
builds (stock_event_YYYY-MM.parquet, shop_report_YYYY-MM.parquet), reads each back and
checks it against the database column by column, and writes manifest.json with the
counts, ranges and sha256 of every file. It never changes the database.

    ~/projects/fire/.venv/bin/python scripts/archive-raw.py --before=2026-11 --out=data/archive-staging

Then copy the folder to SVR (/data/store/projects/tasmac/raw-archive/), verify the
sha256 there, and only then drop the rows from the live database (see the memory note
"tasmac raw archive"). Set meta raw_from_day so rollups and analytics never rebuild
an archived day.
"""
import argparse
import hashlib
import importlib.util
import json
import sqlite3
import sys
from pathlib import Path

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("build_release", ROOT / "scripts" / "build-release.py")
br = importlib.util.module_from_spec(spec)
spec.loader.exec_module(br)

TABLES = (("stock_event", "event_id"), ("shop_report", "snapshot_id, shop_no"))


def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def db_checks(c, table, lo, hi, cols):
    """Per column, from SQLite: non-null count and a sum that the Parquet side can reproduce."""
    parts = ["COUNT(*)"]
    for name, kind in cols:
        parts.append(f"COUNT({name})")
        if kind == "ts":
            parts.append(f"SUM(CAST(strftime('%s', {name}) AS INTEGER))")
        elif kind == "date":
            parts.append(f"SUM(CAST(julianday({name}) AS INTEGER))")
        elif kind == "int":
            parts.append(f"SUM({name})")
        else:
            parts.append(f"SUM(LENGTH({name}))")
    r = c.execute(f"SELECT {', '.join(parts)} FROM {table} WHERE snapshot_id BETWEEN ? AND ?", (lo, hi)).fetchone()
    return list(r)


def parquet_checks(path, cols):
    n = 0
    acc = [[0, 0] for _ in cols]
    for batch in pq.ParquetFile(path).iter_batches(batch_size=500_000):
        n += batch.num_rows
        for i, (name, kind) in enumerate(cols):
            a = batch.column(name)
            acc[i][0] += len(a) - a.null_count
            if kind == "ts":
                s = pc.sum(pc.cast(pc.cast(a, pa.timestamp("s")), pa.int64())).as_py()
            elif kind == "date":
                # julianday of a date at midnight is N.5; CAST to INTEGER truncates to N.
                s = pc.sum(pc.add(pc.cast(pc.cast(a, pa.date32()), pa.int64()), 2440587)).as_py()
            elif kind == "int":
                s = pc.sum(a).as_py()
            else:
                s = pc.sum(pc.utf8_length(a)).as_py()
            acc[i][1] += s or 0
    out = [n]
    for x in acc:
        out += x
    return out


def kinds_of(path):
    out = []
    for f in pq.read_schema(path):
        t = f.type
        out.append((f.name, "ts" if pa.types.is_timestamp(t) else "date" if pa.types.is_date(t)
                    else "int" if pa.types.is_integer(t) else "str"))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--before", required=True, help="first month to keep live, YYYY-MM")
    ap.add_argument("--out", required=True)
    ap.add_argument("--db", default=str(ROOT / "data" / "tasmac.db"))
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(f"file:{a.db}?mode=ro", uri=True)
    months = c.execute(
        "SELECT substr(started_at, 1, 7) m, MIN(snapshot_id), MAX(snapshot_id) FROM snapshot "
        "WHERE substr(started_at, 1, 7) < ? GROUP BY 1 ORDER BY 1", (a.before,)).fetchall()
    keep_from = c.execute("SELECT MIN(snapshot_id) FROM snapshot WHERE substr(started_at, 1, 7) >= ?", (a.before,)).fetchone()[0]
    manifest = {"archived_before_month": a.before, "keep_from_snapshot_id": keep_from,
                "raw_from_day": f"{a.before}-01", "files": []}
    ok = True
    for m, lo, hi in months:
        for table, order in TABLES:
            p = out / table / f"{table}_{m}.parquet"
            p.parent.mkdir(exist_ok=True)
            n = br.write_parquet(c.execute(f"SELECT * FROM {table} WHERE snapshot_id BETWEEN ? AND ? ORDER BY {order}", (lo, hi)), p)
            cols = kinds_of(p)
            want, got = db_checks(c, table, lo, hi, cols), parquet_checks(p, cols)
            same = want == got
            ok &= same
            rng = {}
            if table == "stock_event":
                rng = dict(zip(("min_event_id", "max_event_id"),
                               c.execute("SELECT MIN(event_id), MAX(event_id) FROM stock_event WHERE snapshot_id BETWEEN ? AND ?", (lo, hi)).fetchone()))
            entry = {"file": f"{table}/{p.name}", "table": table, "month": m, "snapshot_ids": [lo, hi], **rng,
                     "rows": n, "bytes": p.stat().st_size, "sha256": sha256(p), "verified": same,
                     "checks": {"columns": [k for k, _ in cols], "db": want, "parquet": got}}
            manifest["files"].append(entry)
            print(f"{entry['file']}: {n:,} rows, {entry['bytes'] / 1e6:.0f} MB, {'verified' if same else 'MISMATCH'}", flush=True)
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1) + "\n")
    print("all verified" if ok else "MISMATCH, do not drop anything")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
