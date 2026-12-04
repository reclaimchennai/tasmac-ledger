"""
The TASMAC price index: what the same bottles cost, month by month, from the first
MRP list we have (10 Sep 2012 = 100) to today.

How it is made
  * Prices are TASMAC's own, from mrp_history: the dated MRP lists, then the live
    feed from 5 Aug 2026. A price holds until the next one for that bottling.
  * The 25 May 2023 list carries the prices of the 7 Mar 2022 hike (there is no
    list from that date, no hike was reported in between, and Tamil Nadu's CPI for
    pan, tobacco and intoxicants jumps in Mar 2022 and not in May 2023), so its rows
    take effect from 7 Mar 2022.
  * The basket is what sells today: each bottling weighted by the bottles this feed
    has seen sold since ANALYSIS_FROM. Month to month the index moves by the change
    in the basket's cost over the bottlings priced in both months, so a brand that
    comes or goes never moves it (a chain-linked Laspeyres index).
  * Sub-indices do the same within one drink.

The Feb 2020 hike has no list of its own; it is inside the 7 May 2020 list, so the
index takes both 2020 rises in May.
"""
import datetime as _dt
import json
import sqlite3
from bisect import bisect_right
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "data" / "tasmac.db"
CPI = ROOT / "src" / "data" / "cpi-tn.json"
ANALYSIS_FROM = "2026-08-10"
SHIFT = {"2023-05-25": "2022-03-07"}      # list date -> date its prices took effect
START = (2012, 9)
CATS = ["BRANDY", "WHISKY", "RUM", "VODKA", "BEER", "WINE"]
HIKES = [  # (month, what the press reported); used only to label steps
    ("2014-11", "Rs 10 on an ordinary or medium quarter, Rs 20 on premium (announced Aug 2014)"),
    ("2017-10", "new MRP list from 13 Oct 2017"),
    ("2020-05", "Rs 10 on a quarter in Feb 2020, then a 15% excise rise in May 2020"),
    ("2022-03", "Rs 10 on an ordinary quarter, Rs 20 on medium and premium, Rs 10 on beer"),
    ("2024-02", "Rs 10 on an ordinary or medium quarter, Rs 20 on premium"),
]


def months(until: str):
    y, m = START
    out = []
    while f"{y}-{m:02d}" <= until:
        out.append(f"{y}-{m:02d}")
        y, m = (y, m + 1) if m < 12 else (y + 1, 1)
    return out


def build(db: Path = DB) -> dict:
    c = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    q = dict(c.execute("SELECT sku_id, SUM(units) FROM fact_sales WHERE day >= ? GROUP BY sku_id", (ANALYSIS_FROM,)))
    cat = dict(c.execute("SELECT sku_id, category FROM v_sku_full"))
    hist = defaultdict(list)
    for sku, mrp, frm in c.execute("SELECT sku_id, mrp, date(observed_from) FROM mrp_history ORDER BY sku_id, observed_from"):
        if q.get(sku):
            hist[sku].append((SHIFT.get(frm, frm), mrp))
    for v in hist.values():
        v.sort()
    keys = {s: [d for d, _ in v] for s, v in hist.items()}
    today = c.execute("SELECT date('now', '+330 minutes')").fetchone()[0]
    ms = months(today[:7])

    def price(sku, d):
        i = bisect_right(keys[sku], d)
        return hist[sku][i - 1][1] if i else None

    # a month's price is the one in force on its last day (today, for this month)
    ends = [today if m == today[:7] else f"{m}-31" for m in ms]
    P = [{s: p for s in hist if (p := price(s, e)) is not None} for e in ends]

    def series(filt):
        idx = [100.0]
        for a, b in zip(P, P[1:]):
            common = [s for s in a if s in b and filt(s)]
            la = sum(q[s] * a[s] for s in common)
            idx.append(idx[-1] * (sum(q[s] * b[s] for s in common) / la if la else 1.0))
        return [round(v, 2) for v in idx]

    out = {"months": ms, "all": series(lambda s: True), "cats": {k: series(lambda s, k=k: cat.get(s) == k) for k in CATS}}
    # share of the basket (by rupees today) each drink carries
    tot = sum(q[s] * P[-1][s] for s in P[-1])
    out["weights"] = {k: round(sum(q[s] * P[-1][s] for s in P[-1] if cat.get(s) == k) / tot, 4) for k in CATS}
    # the most-bought quarter, month by month
    top = c.execute("""SELECT f.sku_id FROM fact_sales f JOIN v_sku_full v USING (sku_id) WHERE v.volume_ml = 180 AND f.day >= ?
                       GROUP BY f.sku_id ORDER BY SUM(f.units) DESC LIMIT 1""", (ANALYSIS_FROM,)).fetchone()[0]
    pl, pln = c.execute("SELECT product_line_id, product_line FROM v_sku_full WHERE sku_id = ?", (top,)).fetchone()
    ta = c.execute("SELECT text FROM name_i18n WHERE entity = 'product_line' AND entity_id = ? AND lang = 'ta'", (pl,)).fetchone()
    out["quarter"] = {"sku_id": top, "product_line_id": pl, "name": pln, "name_ta": ta[0] if ta else None,
                      "price": [p.get(top) for p in P]}
    # Tamil Nadu CPI, on the same base: its first month is set to the index's value that month
    cpi = json.loads(CPI.read_text(encoding="utf-8"))
    for k in ("general", "pti"):
        s = cpi[k]
        m0 = min(m for m in s if m in ms)
        base = out["all"][ms.index(m0)]
        out["cpi_" + k] = [round(s[m] / s[m0] * base, 2) if m in s else None for m in ms]
    # the steps: every month the index moved by 1% or more
    a = out["all"]
    out["steps"] = [{"month": ms[i], "change": round(a[i] / a[i - 1] - 1, 4), "note": dict(HIKES).get(ms[i], "")}
                    for i in range(1, len(ms)) if abs(a[i] / a[i - 1] - 1) >= 0.01]
    # TASMAC's own Deepavali takings (eve and day, a day) against the index that month
    fest = json.loads((ROOT / "src" / "data" / "festivals.json").read_text(encoding="utf-8"))["history"]["deepavali"]
    dv = []
    for y in sorted(fest, key=lambda r: r["year"]):
        pd, day = y.get("perDay", {}), y["day"]
        eve = (_dt.date.fromisoformat(day) - _dt.timedelta(days=1)).isoformat()
        if eve in pd and day in pd and day[:7] in ms:
            dv.append({"year": y["year"], "day": day, "rev_cr": round((pd[eve] + pd[day]) / 2, 2), "index": out["all"][ms.index(day[:7])]})
    out["deepavali"] = dv
    out["basket"] = {"bottlings": len(P[-1]), "since": ANALYSIS_FROM}
    out["built"] = today
    return out


if __name__ == "__main__":
    import sys
    d = build()
    a, ms = d["all"], d["months"]
    for y in range(2013, 2027):
        i = ms.index(f"{y}-01")
        print(y, a[i], d["cpi_general"][i], d["cpi_pti"][i], {k: d["cats"][k][i] for k in CATS})
    print("now", ms[-1], a[-1], {k: d["cats"][k][-1] for k in CATS})
    print("steps", d["steps"])
    print("weights", d["weights"])
    print("quarter", d["quarter"]["name"], sorted(set(p for p in d["quarter"]["price"] if p)))
    if "--json" in sys.argv:
        (ROOT / "data" / "tasmac-index.json").write_text(json.dumps(d), encoding="utf-8")
