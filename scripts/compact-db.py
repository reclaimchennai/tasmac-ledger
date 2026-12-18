#!/usr/bin/env python3
"""Build a smaller copy of tasmac.db without the raw rows already archived on SVR.

Run after scripts/archive-raw.py has written, uploaded and verified the months. The
live database is only read; the new one is built beside it and swapped in by hand.

  build    with everything running: schema, every table (the two raw tables only from
           --keep-from snapshot on), then indexes and a quick_check.
  catchup  with the watcher and bot stopped: rows written since the build, a fresh copy of
           every other table, sqlite_sequence, meta raw_from_day, and a count check of
           every table against the live database. Exits non-zero on any difference.

    python3 scripts/compact-db.py build   --keep-from=6127 --raw-from-day=2026-11-01
    python3 scripts/compact-db.py catchup --keep-from=6127 --raw-from-day=2026-11-01
"""
import argparse
import sqlite3
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIVE = ROOT / "data" / "tasmac.db"
NEW = ROOT / "data" / "tasmac.compact.db"
RAW = {"stock_event": "event_id", "shop_report": None}


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def connect():
    n = sqlite3.connect(NEW, isolation_level=None, uri=False)
    n.execute("PRAGMA main.cache_size = -200000")
    n.execute(f"ATTACH DATABASE 'file:{LIVE}?mode=ro' AS src")
    return n


def tables(n):
    return [r[0] for r in n.execute(
        "SELECT name FROM src.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid")]


def build(a):
    if NEW.exists():
        sys.exit(f"{NEW} exists; remove it first")
    n = connect()
    # main. only: a bare journal_mode would also try to change the attached live database.
    n.execute("PRAGMA main.journal_mode = OFF")
    n.execute("PRAGMA main.synchronous = OFF")
    for (sql,) in n.execute("SELECT sql FROM src.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid").fetchall():
        n.execute(sql)
    for t in tables(n):
        t0 = time.time()
        where = " WHERE snapshot_id >= ?" if t in RAW else ""
        n.execute("BEGIN")
        n.execute(f'INSERT INTO main."{t}" SELECT * FROM src."{t}"{where}', (a.keep_from,) if where else ())
        n.execute("COMMIT")
        rows = n.execute(f'SELECT COUNT(*) FROM main."{t}"').fetchone()[0]
        log(f"{t}: {rows:,} rows, {time.time() - t0:.0f}s")
    for kind in ("index", "view", "trigger"):
        for name, sql in n.execute("SELECT name, sql FROM src.sqlite_master WHERE type = ? AND sql IS NOT NULL ORDER BY rowid", (kind,)).fetchall():
            t0 = time.time()
            n.execute(sql)
            log(f"{kind} {name}, {time.time() - t0:.0f}s")
    r = n.execute("PRAGMA main.quick_check").fetchone()[0]
    log("quick_check", r)
    if r != "ok":
        sys.exit(1)


def catchup(a):
    n = connect()
    n.execute("PRAGMA main.synchronous = NORMAL")
    n.execute("BEGIN")
    # The raw tables: only what arrived after the build. shop_report rows of the last
    # snapshot seen may have been mid-write, so that snapshot is copied again whole.
    e = n.execute("SELECT COALESCE(MAX(event_id), 0) FROM main.stock_event").fetchone()[0]
    k = n.execute("INSERT INTO main.stock_event SELECT * FROM src.stock_event WHERE event_id > ?", (e,)).rowcount
    s = n.execute("SELECT COALESCE(MAX(snapshot_id), ?) FROM main.shop_report", (a.keep_from,)).fetchone()[0]
    n.execute("DELETE FROM main.shop_report WHERE snapshot_id >= ?", (s,))
    j = n.execute("INSERT INTO main.shop_report SELECT * FROM src.shop_report WHERE snapshot_id >= ?", (s,)).rowcount
    log(f"stock_event +{k:,}, shop_report from snapshot {s} {j:,}")
    for t in tables(n):
        if t in RAW:
            continue
        n.execute(f'DELETE FROM main."{t}"')
        n.execute(f'INSERT INTO main."{t}" SELECT * FROM src."{t}"')
    n.execute("DELETE FROM main.sqlite_sequence")
    n.execute("INSERT INTO main.sqlite_sequence SELECT * FROM src.sqlite_sequence")
    n.execute("INSERT INTO main.meta(key, value) VALUES ('raw_from_day', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
              (a.raw_from_day,))
    n.execute("COMMIT")
    n.execute(f"PRAGMA main.user_version = {n.execute('PRAGMA src.user_version').fetchone()[0]}")

    bad = 0
    for t in tables(n):
        where = " WHERE snapshot_id >= ?" if t in RAW else ""
        args = (a.keep_from,) if where else ()
        live = n.execute(f'SELECT COUNT(*) FROM src."{t}"{where}', args).fetchone()[0]
        new = n.execute(f'SELECT COUNT(*) FROM main."{t}"').fetchone()[0]
        if t == "meta":
            live += 0 if n.execute("SELECT 1 FROM src.meta WHERE key = 'raw_from_day'").fetchone() else 1
        if live != new:
            bad += 1
            log(f"DIFFERENT {t}: live {live:,}, new {new:,}")
    for col, t in (("event_id", "stock_event"), ("snapshot_id", "shop_report")):
        x = n.execute(f"SELECT (SELECT MAX({col}) FROM src.{t}), (SELECT MAX({col}) FROM main.{t})").fetchone()
        if x[0] != x[1]:
            bad += 1
            log(f"DIFFERENT max {t}.{col}: {x}")
    seq = n.execute("SELECT COUNT(*) FROM (SELECT * FROM src.sqlite_sequence EXCEPT SELECT * FROM main.sqlite_sequence)").fetchone()[0]
    bad += seq
    n.close()
    w = sqlite3.connect(NEW)
    w.execute("PRAGMA journal_mode = WAL")
    w.close()
    log("all tables match" if not bad else f"{bad} differences, do not swap")
    sys.exit(1 if bad else 0)


ap = argparse.ArgumentParser()
ap.add_argument("phase", choices=["build", "catchup"])
ap.add_argument("--keep-from", type=int, required=True)
ap.add_argument("--raw-from-day", required=True)
a = ap.parse_args()
build(a) if a.phase == "build" else catchup(a)
