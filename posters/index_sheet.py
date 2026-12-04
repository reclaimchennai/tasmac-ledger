"""
The TASMAC price index sheet (kind `tasmac-index`), drawn from tindex.build():
what the same bottles cost month by month since 10 Sep 2012 (= 100), against
Tamil Nadu's consumer prices, the real price, each drink, the five rises, the
best-selling quarter and what it means for Deepavali.
"""
import datetime as dt
import math

import prices
import render as R
from render import INK, MUTED, MARK, SEQ, RULE, WEEK, W, PAD, CAT_COLOR, esc, nice_max, page

S = {
    "en": {
        "kicker": "TASMAC PRICES · THE TASMAC INDEX · SEP 2012 – {now}",
        "title": "The TASMAC price index",
        "sub": "What the same bottles cost, month by month, from TASMAC's own MRP lists. Every bottling on sale today counts by how much of it sells. 10 Sep 2012 is 100.",
        "h_now": "the index today", "h_now_s": "Sep 2012 is 100",
        "h_rise": "since Sep 2012", "h_rise_s": "{pct} a year on average",
        "h_cpi": "Tamil Nadu's prices", "h_cpi_s": "all goods and services, to {month}",
        "h_hikes": "price rises", "h_hikes_s": "the whole rise came in these steps",
        "lines": "The index against Tamil Nadu's prices", "lines_s": "The TASMAC index, Tamil Nadu's consumer price index and its pan, tobacco and intoxicants group, all started at the index's own value. Each step is a price rise, labelled with its size. The gaps between rises were {gaps} months, and it is now {since} months since the last.",
        "dv": "Half of Deepavali's rise is the price", "dv_s": "TASMAC's own Deepavali takings a day, in crore rupees (the eve and the day). The lower part is the same bottles at 2015 prices, the upper part is what price rises added since.",
        "dv_vol": "At 2015 prices", "dv_price": "Added by price rises", "hike": "price rise",
        "l_tasmac": "TASMAC index", "l_cpi": "TN consumer prices", "l_pti": "TN pan, tobacco, intoxicants",
        "real": "The real price", "real_s": "The index divided by Tamil Nadu's consumer prices. 100 is the Sep 2012 price in today's money.",
        "cats": "By drink", "cats_s": "Each drink's own index since Sep 2012, and its share of spending today",
        "steps": "The five rises", "steps_s": "The gaps between them were {gaps} months. It is now {since} months since the last.",
        "quarter": "The bottle that sells most", "quarter_s": "A 180 ml quarter of {name}, after each step",
        "cols": ["Month", "Rise", "What the press reported"],
        "notes": {
            "2014-11": "₹10 on an ordinary or medium quarter, ₹20 on premium",
            "2017-10": "A new MRP list from 13 Oct 2017",
            "2020-05": "₹10 on a quarter in Feb, then a 15% excise rise in May",
            "2022-03": "₹10 on an ordinary quarter, ₹20 above, ₹10 on beer",
            "2024-02": "₹10 on an ordinary or medium quarter, ₹20 on premium",
        },
        "c1": "Kept pace, no more", "c1_s": "TASMAC's prices since Sep 2012, against {cpi} for Tamil Nadu's prices to {month}. In real terms the same bottles cost {real} than in 2012.",
        "c1_less": "{pct} less", "c1_more": "{pct} more",
        "c2": "A sawtooth", "c2_v": "{lo} to {hi}", "c2_s": "the range of the real price since 2012. Each rise lifts it, then inflation wears it down until the next one.",
        "c3": "Beer got cheaper", "c3_s": "Beer's index rose least. In real terms a beer costs {beer} less than in 2012, while rum and vodka kept up with prices or ran ahead.",
        "c4": "Deepavali", "c4_v": "Half", "c4_s": "of the rise in TASMAC's Deepavali takings from 2015 to 2025 is the price. Takings rose {r}, prices {p}, and the bottles {v}.",
        "foot1": "Prices are TASMAC's own, from its MRP lists of {lists} and the live feed since 5 Aug 2026. A price holds until the next one for that bottling. The 25 May 2023 list is taken as the prices of the 7 Mar 2022 rise, since no list exists from that date, none was reported in between, and Tamil Nadu's CPI for intoxicants jumps in Mar 2022 and not in May 2023. The Feb 2020 rise has no list of its own and shows in May 2020.",
        "foot2": "The basket is every bottling on sale, weighted by the bottles this feed has seen sold since 10 Aug 2026. Month to month the index moves by the change in the basket's cost over the bottlings priced in both months, so a brand that comes or goes never moves it.",
        "foot3": "Consumer prices are MoSPI's CPI for Tamil Nadu (base 2012, rural and urban combined), which ends in Dec 2025 and skips Mar to May 2020. Deepavali takings are TASMAC's own figures as its officials gave them to the press. The monthly index is in opendata/prices/tasmac_index_monthly.csv.",
        "foot4": "Rendered {now} from tasmac.reclaimchennai.city/db · @reclaimchennai.",
    },
    "ta": {
        "kicker": "டாஸ்மாக் விலை · டாஸ்மாக் குறியீடு · செப் 2012 – {now}",
        "title": "டாஸ்மாக் விலைக் குறியீடு",
        "sub": "அதே பாட்டில்களின் விலை, மாதந்தோறும், டாஸ்மாக்கின் விலைப் பட்டியல்களிலிருந்து. இன்று விற்கும் ஒவ்வொரு பாட்டிலும் அது விற்கும் அளவுப்படி. 10 செப் 2012 என்பது 100.",
        "h_now": "இன்றைய குறியீடு", "h_now_s": "செப் 2012 என்பது 100",
        "h_rise": "செப் 2012 முதல்", "h_rise_s": "ஆண்டுக்குச் சராசரி {pct}",
        "h_cpi": "தமிழ்நாட்டு விலைகள்", "h_cpi_s": "எல்லாப் பொருட்களும் சேவைகளும், {month} வரை",
        "h_hikes": "விலையேற்றங்கள்", "h_hikes_s": "முழு உயர்வும் இந்தப் படிகளில்",
        "lines": "குறியீடும் தமிழ்நாட்டு விலைகளும்", "lines_s": "டாஸ்மாக் குறியீடு, தமிழ்நாட்டு நுகர்வோர் விலைக் குறியீடு, அதன் பான், புகையிலை, போதைப்பொருள் பிரிவு; மூன்றும் ஒரே தொடக்கத்திலிருந்து. ஒவ்வொரு படியும் ஒரு விலையேற்றம், அதன் அளவுடன். இடைவெளிகள் {gaps} மாதங்கள்; கடைசி விலையேற்றத்திலிருந்து இப்போது {since} மாதங்கள்.",
        "dv": "தீபாவளி விற்பனை உயர்வில் பாதி விலையேற்றம்", "dv_s": "டாஸ்மாக்கின் தீபாவளி நாளொன்றுக்கு விற்பனை, கோடி ரூபாயில் (முன்தினமும் பண்டிகை நாளும்). கீழ்ப் பகுதி 2015 விலையில் அதே பாட்டில்கள்; மேல் பகுதி அதன்பின் விலையேற்றம் சேர்த்தது.",
        "dv_vol": "2015 விலையில்", "dv_price": "விலையேற்றம் சேர்த்தது", "hike": "விலையேற்றம்",
        "l_tasmac": "டாஸ்மாக் குறியீடு", "l_cpi": "த.நா நுகர்வோர் விலை", "l_pti": "த.நா பான், புகையிலை, போதை",
        "real": "உண்மை விலை", "real_s": "குறியீட்டைத் தமிழ்நாட்டு நுகர்வோர் விலையால் வகுத்தது. 100 என்பது செப் 2012 விலை, இன்றைய பணத்தில்.",
        "cats": "மது வகைவாரியாக", "cats_s": "செப் 2012 முதல் ஒவ்வொரு வகையின் குறியீடு, இன்றைய செலவில் அதன் பங்கு",
        "steps": "ஐந்து விலையேற்றங்கள்", "steps_s": "அவற்றுக்கு இடையிலான இடைவெளி {gaps} மாதங்கள். கடைசி விலையேற்றத்திலிருந்து இப்போது {since} மாதங்கள்.",
        "quarter": "அதிகம் விற்கும் பாட்டில்", "quarter_s": "{name} 180 மி.லி குவார்ட்டர், ஒவ்வொரு படிக்குப் பின்னும்",
        "cols": ["மாதம்", "உயர்வு", "செய்திகள் சொன்னது"],
        "notes": {
            "2014-11": "சாதாரண, நடுத்தரக் குவார்ட்டருக்கு ₹10, பிரீமியத்துக்கு ₹20",
            "2017-10": "13 அக் 2017 முதல் புதிய விலைப் பட்டியல்",
            "2020-05": "பிப்ரவரியில் குவார்ட்டருக்கு ₹10, மேயில் 15% கலால் உயர்வு",
            "2022-03": "சாதாரணக் குவார்ட்டருக்கு ₹10, மற்றவைக்கு ₹20, பீருக்கு ₹10",
            "2024-02": "சாதாரண, நடுத்தரக் குவார்ட்டருக்கு ₹10, பிரீமியத்துக்கு ₹20",
        },
        "c1": "இணையாக, அதற்கு மேல் இல்லை", "c1_s": "செப் 2012 முதல் டாஸ்மாக் விலை; {month} வரை தமிழ்நாட்டு விலைகள் {cpi}. உண்மை மதிப்பில் அதே பாட்டில்கள் 2012-ஐ விட {real}.",
        "c1_less": "{pct} குறைவு", "c1_more": "{pct} அதிகம்",
        "c2": "ரம்பப் பல் போல", "c2_v": "{lo} முதல் {hi}", "c2_s": "2012 முதல் உண்மை விலையின் வரம்பு. ஒவ்வொரு விலையேற்றமும் அதை உயர்த்துகிறது; அடுத்தது வரை பணவீக்கம் அதைக் குறைக்கிறது.",
        "c3": "பீர் மலிவானது", "c3_s": "பீரின் குறியீடே குறைவாக உயர்ந்தது. உண்மை மதிப்பில் ஒரு பீர் 2012-ஐ விட {beer} குறைவு; ரம், ஓட்கா விலைகளுக்கு இணையாகவோ அதற்கு மேலாகவோ ஏறின.",
        "c4": "தீபாவளி", "c4_v": "பாதி", "c4_s": "2015 முதல் 2025 வரை டாஸ்மாக் தீபாவளி விற்பனை உயர்வில் பாதி விலையேற்றம். விற்பனை {r}, விலை {p}, பாட்டில்கள் {v} உயர்ந்தன.",
        "foot1": "விலைகள் டாஸ்மாக்கினுடையவை, அதன் விலைப் பட்டியல்களிலிருந்தும் ({lists}) 5 ஆக 2026 முதல் நேரடித் தரவிலிருந்தும். ஒரு விலை அந்தப் பாட்டிலின் அடுத்த விலை வரை நிற்கும். 7 மார் 2022 விலையேற்றப் பட்டியல் இல்லாததாலும், இடையில் வேறு விலையேற்றம் இல்லாததாலும், தமிழ்நாட்டு CPI-யின் போதைப்பொருள் பிரிவு மார் 2022-இல் உயர்ந்து மே 2023-இல் உயராததாலும், 25 மே 2023 பட்டியல் 7 மார் 2022 விலைகளாகக் கொள்ளப்பட்டது. பிப் 2020 விலையேற்றத்துக்குத் தனிப் பட்டியல் இல்லை; அது மே 2020-இல் தெரிகிறது.",
        "foot2": "கூடை என்பது விற்பனையில் உள்ள ஒவ்வொரு பாட்டிலும், 10 ஆக 2026 முதல் இத்தரவு கண்ட விற்பனைப்படி எடையிட்டது. மாதத்துக்கு மாதம், இரண்டு மாதங்களிலும் விலை உள்ள பாட்டில்களின் கூடைச் செலவு மாற்றத்தால் குறியீடு நகர்கிறது; எனவே ஒரு பிராண்ட் வருவதோ போவதோ அதை நகர்த்தாது.",
        "foot3": "நுகர்வோர் விலை MoSPI-யின் தமிழ்நாட்டு CPI (அடிப்படை 2012, கிராம நகர ஒருங்கிணைந்தது), டிச 2025 வரை, மார் முதல் மே 2020 வரை இல்லை. தீபாவளி விற்பனை டாஸ்மாக் அதிகாரிகள் செய்தியாளர்களுக்குச் சொன்னது. மாதாந்திரக் குறியீடு opendata/prices/tasmac_index_monthly.csv-இல்.",
        "foot4": "{now} அன்று tasmac.reclaimchennai.city/db இலிருந்து உருவாக்கப்பட்டது · @reclaimchennai.",
    },
}


def svg_months(ms, lines, w, h, font, marks=(), base=None, lo=None):
    """Monthly lines on one scale; year ticks; step labels above the first line."""
    left, top, bottom, right = 64, 34 if marks else 16, 40, 16
    iw, ih = w - left - right, h - top - bottom
    vals = [v for _, _, _, _, _, vs in lines for v in vs if v is not None]
    lo = lo if lo is not None else math.floor(min(vals) / 10) * 10
    ymax, step = nice_max(max(vals) - lo)
    hi = lo + ymax
    n = len(ms)
    x = lambda i: left + i / (n - 1) * iw
    y = lambda v: top + ih - (v - lo) / (hi - lo) * ih
    o = [f'<svg width="{w}" height="{h}" xmlns="http://www.w3.org/2000/svg" font-family="{font}">']
    v = lo
    while v <= hi + 0.1:
        o.append(f'<line x1="{left}" x2="{w - right}" y1="{y(v):.1f}" y2="{y(v):.1f}" stroke="{RULE}"/>')
        o.append(f'<text x="{left - 10}" y="{y(v) + 6:.1f}" text-anchor="end" font-size="17" fill="{MUTED}">{v:.0f}</text>')
        v += step
    if base is not None:
        o.append(f'<line x1="{left}" x2="{w - right}" y1="{y(base):.1f}" y2="{y(base):.1f}" stroke="{MUTED}" stroke-width="1.5"/>')
    for _, _, col, sw, dash, vs in reversed(lines):
        segs, cur = [], []
        for i, val in enumerate(vs):
            if val is None:
                if cur: segs.append(cur); cur = []
            else:
                cur.append(f"{x(i):.1f},{y(val):.1f}")
        if cur: segs.append(cur)
        for sg in segs:
            o.append(f'<polyline points="{" ".join(sg)}" fill="none" stroke="{col}" stroke-width="{sw}" stroke-linejoin="round"'
                     + (f' stroke-dasharray="{dash}" stroke-linecap="round"' if dash else "") + "/>")
    first = lines[0][5]
    for m, lab in marks:
        if m in ms:
            i = ms.index(m)
            o.append(f'<text x="{x(i):.1f}" y="{y(first[i]) - 12:.1f}" text-anchor="middle" font-size="19" font-weight="700" fill="{INK}">{esc(lab)}</text>')
    for i, m in enumerate(ms):
        if m.endswith("-01") and int(m[:4]) % 2 == 0:
            o.append(f'<text x="{x(i):.1f}" y="{h - 10}" text-anchor="middle" font-size="17" fill="{MUTED}">{m[:4]}</text>')
    o.append(f'<line x1="{left}" x2="{w - right}" y1="{top + ih}" y2="{top + ih}" stroke="#b9b2a4" stroke-width="1.2"/></svg>')
    return "".join(o)


def index_sheet(D, lang) -> str:
    t, s = R.T[lang], S[lang]
    f = t["font"]
    inner = W - 2 * PAD
    ms, a = D["months"], D["all"]
    n = len(ms)
    mlab = lambda m: f"{t['mon'][int(m[5:7]) - 1]} {m[:4]}"
    pc = lambda v: f"{'+' if v >= 0 else '−'}{abs(v * 100):.0f}%"
    pu = lambda v: f"{abs(v * 100):.0f}%"
    lc = max(i for i, v in enumerate(D["cpi_general"]) if v is not None)
    real = [(v / g * 100 if g else None) for v, g in zip(a, D["cpi_general"])]
    steps = [x for x in D["steps"] if x["change"] > 0]
    cagr = (a[-1] / 100) ** (12 / (n - 1)) - 1

    hero = f"""<div class="hero">
      <div class="big"><div class="v">{a[-1]:.1f}</div><div class="l">{esc(s['h_now'])}<br>{esc(s['h_now_s'])}</div></div>
      <div class="big"><div class="v">{pc(a[-1] / 100 - 1)}</div><div class="l">{esc(s['h_rise'])}<br>{esc(s['h_rise_s'].format(pct=f'{cagr * 100:.1f}%'))}</div></div>
      <div class="big"><div class="v">{pc(D['cpi_general'][lc] / 100 - 1)}</div><div class="l">{esc(s['h_cpi'])}<br>{esc(s['h_cpi_s'].format(month=mlab(ms[lc])))}</div></div>
      <div class="big"><div class="v">{len(steps)}</div><div class="l">{esc(s['h_hikes'])}<br>{esc(s['h_hikes_s'])}</div></div>
    </div>"""

    gaps = []
    for x, y in zip(steps, steps[1:]):
        gaps.append((int(y["month"][:4]) - int(x["month"][:4])) * 12 + int(y["month"][5:]) - int(x["month"][5:]))
    last = steps[-1]["month"]
    since = (int(ms[-1][:4]) - int(last[:4])) * 12 + int(ms[-1][5:]) - int(last[5:])
    and_ = " and " if lang == "en" else ", "
    gaps_s = ", ".join(map(str, gaps[:-1])) + and_ + str(gaps[-1])
    lines = [("all", s["l_tasmac"], MARK, 5, "", a), ("cpi", s["l_cpi"], INK, 3, "10 8", D["cpi_general"]), ("pti", s["l_pti"], WEEK, 3.5, "2 8", D["cpi_pti"])]
    leg = '<div class="legend">' + "".join(
        f'<span><i style="background:{c};height:{4 if not d else 3}px;vertical-align:4px;width:26px"></i>{esc(lab)}</span>' for _, lab, c, _, d, _ in lines) + "</div>"
    rowA = f"""<section class="panel"><h2>{esc(s['lines'])}</h2><p class="ps">{esc(s['lines_s'].format(gaps=gaps_s, since=since))}</p>{leg}
      {svg_months(ms, lines, inner, 360 if lang == 'en' else 330, f, marks=[(x['month'], pc(x['change'])) for x in steps])}</section>"""

    lw = int(inner * 0.56)
    rw = inner - lw - 26
    cats = sorted([(t["cat"][k] + f" · {D['weights'][k] * 100:.1f}%".replace(".0%", "%") if D["weights"][k] < 0.01 else t["cat"][k] + f" · {D['weights'][k] * 100:.0f}%",
                    D["cats"][k][-1] / 100 - 1, CAT_COLOR[k]) for k in D["cats"]], key=lambda r: -r[1])
    rowB = f"""<div class="row" style="grid-template-columns: {lw}px 1fr">
      <section class="panel"><h2>{esc(s['real'])}</h2><p class="ps">{esc(s['real_s'])}</p>{svg_months(ms, [("real", s['real'], MARK, 4, "", real)], lw, 290 if lang == 'en' else 250, f, base=100, lo=80)}</section>
      <section class="panel"><h2>{esc(s['cats'])}</h2><p class="ps">{esc(s['cats_s'])}</p>{R.svg_lift(cats, rw, f, label_w=230 if lang == 'en' else 250, row_h=46)}</section>
    </div>"""

    qp = []
    for m, p in zip(ms, D["quarter"]["price"]):
        if p is not None and (not qp or qp[-1][1] != p):
            qp.append((m, p))
    qname = (D["quarter"].get("name_ta") if lang == "ta" else None) or D["quarter"]["name"].title()
    qw = int(inner * 0.36)
    dvw = inner - qw - 26
    b15 = next((d["index"] for d in D["deepavali"] if d["year"] == 2015), D["deepavali"][0]["index"])
    dvr = []
    for i, d in enumerate(D["deepavali"]):
        r = {"year": d["year"], "rev": d["rev_cr"], "vol": d["rev_cr"] / (d["index"] / b15)}
        if i:
            r["hike"] = d["index"] > D["deepavali"][i - 1]["index"] * 1.005
        dvr.append(r)
    dleg = (f'<div class="legend"><span><i style="background:{MARK}"></i>{esc(s["dv_vol"])}</span>'
            f'<span><i style="background:{SEQ[0]}"></i>{esc(s["dv_price"])}</span></div>')
    rowC = f"""<div class="row" style="grid-template-columns: {dvw}px 1fr">
      <section class="panel"><h2>{esc(s['dv'])}</h2><p class="ps">{esc(s['dv_s'])}</p>{dleg}{prices.svg_split(dvr, t, s, dvw, 340 if lang == 'en' else 330, f)}</section>
      <section class="panel"><h2>{esc(s['quarter'])}</h2><p class="ps">{esc(s['quarter_s'].format(name=qname))}</p>{R.svg_columns([mlab(m) for m, _ in qp], [p for _, p in qp], lambda v: f'₹{v:.0f}', qw, 340 if lang == 'en' else 320, f, label_size=16)}</section>
    </div>"""

    rl = real[lc]
    real_txt = (s["c1_less"] if rl < 100 else s["c1_more"]).format(pct=pu(rl / 100 - 1))
    rv = [v for v in real if v is not None]
    beer = D["cats"]["BEER"][lc] / D["cpi_general"][lc]
    dv = D["deepavali"]
    d0, d1 = dv[0], dv[-1]
    vol = lambda d: d["rev_cr"] / d["index"]
    cards = f"""<div class="cards" style="grid-template-columns: 1fr 1fr 1fr 1fr">
      <div class="card"><h2>{esc(s['c1'])}</h2><div class="v">{pc(a[lc] / 100 - 1)}</div><div class="m">{esc(s['c1_s'].format(cpi=pc(D['cpi_general'][lc] / 100 - 1), month=mlab(ms[lc]), real=real_txt))}</div></div>
      <div class="card"><h2>{esc(s['c2'])}</h2><div class="v">{esc(s['c2_v'].format(lo=round(min(rv)), hi=round(max(rv))))}</div><div class="m">{esc(s['c2_s'])}</div></div>
      <div class="card"><h2>{esc(s['c3'])}</h2><div class="v">{pc(D['cats']['BEER'][-1] / 100 - 1)}</div><div class="m">{esc(s['c3_s'].format(beer=pu(1 - beer)))}</div></div>
      <div class="card"><h2>{esc(s['c4'])}</h2><div class="v">{esc(s['c4_v'])}</div><div class="m">{esc(s['c4_s'].format(r=pu(d1['rev_cr'] / d0['rev_cr'] - 1), p=pu(d1['index'] / d0['index'] - 1), v=pu(vol(d1) / vol(d0) - 1)))}</div></div>
    </div>"""

    now = dt.datetime.now(R.IST).strftime("%d %b %Y %H:%M") if lang == "en" else dt.datetime.now(R.IST).strftime("%d.%m.%Y %H:%M")
    lists = ", ".join(str(y) for y in (2012, 2014, 2017, 2020, 2021, 2023, 2024, 2025))
    foot = "".join(f"<p>{esc(x)}</p>" for x in (s["foot1"].format(lists=lists), s["foot2"], s["foot3"], s["foot4"].format(now=now)))
    return page(t, s["kicker"].format(now=mlab(ms[-1]).upper() if lang == "en" else mlab(ms[-1])), s["title"], s["sub"], hero + rowA + rowB + rowC + cards, foot)
