#!/usr/bin/env python3
"""
Tell IndexNow search engines (Bing, which ChatGPT search and Copilot use, plus
Yandex, Seznam, Naver) which TASMAC Ledger pages changed, so they recrawl them
promptly instead of waiting for their next pass.

    python3 scripts/indexnow.py          # the pages that change every day
    python3 scripts/indexnow.py --all    # every URL in the sitemap (after a deploy)
    python3 scripts/indexnow.py --dry    # print what would be sent

The key is public by design: it is the file public/<key>.txt, served at the
site root, which proves to the engines that this site sent the list.
"""
import json
import re
import sys
import urllib.request
from pathlib import Path

SITE = "https://tasmac.reclaimchennai.city"
HOST = "tasmac.reclaimchennai.city"
ENDPOINT = "https://api.indexnow.org/indexnow"
BATCH = 10_000  # the protocol's limit per request

# Pages whose numbers move every day: the lists, the area pages, the drink pages, the dashboard.
DAILY = re.compile(r"^/(ta/?)?($|db|shops$|near($|/)|catalogue($|\?c=)|brands($|\?c=)|types/|districts$|elite$|dry-days$|suppliers$)")


def key() -> str:
    keys = [p.stem for p in (Path(__file__).resolve().parent.parent / "public").glob("*.txt") if re.fullmatch(r"[0-9a-f]{32}", p.stem)]
    if len(keys) != 1:
        sys.exit(f"expected one IndexNow key file in public/, found {len(keys)}")
    return keys[0]


def sitemap_urls() -> list[str]:
    req = urllib.request.Request(f"{SITE}/sitemap.xml", headers={"User-Agent": "tasmac-ledger-indexnow"})
    xml = urllib.request.urlopen(req, timeout=120).read().decode()
    return [u.replace("&amp;", "&") for u in re.findall(r"<loc>([^<]+)</loc>", xml)]


def main() -> None:
    every = "--all" in sys.argv
    urls = sitemap_urls()
    if not every:
        urls = [u for u in urls if DAILY.match(u[len(SITE):] or "/")]
    k = key()
    print(f"{len(urls)} URLs")
    if "--dry" in sys.argv:
        print("\n".join(urls[:40]))
        return
    for i in range(0, len(urls), BATCH):
        body = json.dumps({"host": HOST, "key": k, "keyLocation": f"{SITE}/{k}.txt", "urlList": urls[i:i + BATCH]}).encode()
        req = urllib.request.Request(ENDPOINT, data=body, method="POST",
                                     headers={"Content-Type": "application/json; charset=utf-8", "User-Agent": "tasmac-ledger-indexnow"})
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                print(f"batch {i // BATCH + 1}: HTTP {r.status}")
        except urllib.error.HTTPError as e:
            # 200 and 202 are success; 403 means the key file is not reachable yet, 422 a URL outside the host.
            print(f"batch {i // BATCH + 1}: HTTP {e.code} {e.read()[:200]!r}")
            sys.exit(1)


if __name__ == "__main__":
    main()
