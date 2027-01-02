# -*- coding: utf-8 -*-
"""Search & download clean real photographs (Wikimedia Commons + Openverse + optional Unsplash/Pixabay/Pexels).

Works 100% free without API keys via Wikimedia Commons + Openverse.
Optionally activates Unsplash / Pixabay / Pexels when UNSPLASH_ACCESS_KEY,
PIXABAY_API_KEY, or PEXELS_API_KEY are set in the environment or .env.

Usage:
  python scripts/tim_anh.py search "student laptop night" --limit 8
  python scripts/tim_anh.py fetch "coffee desk notebook" --id tranh_ban_lam_viec
  python scripts/tim_anh.py download "https://..." --id tranh_einstein
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path

from _common import ANH_DIR, configure_utf8, is_full_scene_id, load_dotenv_if_any, normalize_id
from matte import process_image

UA = "SoTayVeTaySkill/1.0 (https://github.com/kyvu09/dung-video)"


def _fetch_json(url: str, headers: dict[str, str] | None = None, timeout: float = 8.0) -> tuple[bool, int, dict | None]:
    hdrs = {"User-Agent": UA, "Accept": "application/json"}
    if headers:
        hdrs.update(headers)
    req = urllib.request.Request(url, headers=hdrs)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status = getattr(resp, "status", 200)
            body = resp.read().decode("utf-8", errors="replace")
            return True, status, json.loads(body)
    except urllib.error.HTTPError as e:
        return False, e.code, None
    except Exception:
        return False, 0, None


def _search_unsplash(q: str, landscape: bool) -> tuple[list[dict], str]:
    key = os.environ.get("UNSPLASH_ACCESS_KEY", "").strip()
    if not key:
        return [], ""
    ori = "&orientation=landscape" if landscape else ""
    url = f"https://api.unsplash.com/search/photos?query={urllib.parse.quote(q)}&per_page=8{ori}&content_filter=high"
    ok, st, data = _fetch_json(url, {"Authorization": f"Client-ID {key}", "Accept-Version": "v1"})
    if not ok or not data:
        return [], f"Unsplash error ({st})"
    out = []
    for u in data.get("results") or []:
        urls = u.get("urls") or {}
        thumb = urls.get("small") or urls.get("thumb") or ""
        full = urls.get("regular") or urls.get("small") or ""
        if thumb and full:
            out.append({
                "src": "Unsplash",
                "thumb": thumb,
                "full": full,
                "fallback": urls.get("small") or "",
                "w": int(u.get("width") or 0),
                "h": int(u.get("height") or 0),
                "title": str(u.get("alt_description") or u.get("description") or q)[:90],
                "author": str((u.get("user") or {}).get("name") or "")[:50],
                "lic": "Unsplash Free",
            })
    return out, ""


def _search_pixabay(q: str, landscape: bool) -> tuple[list[dict], str]:
    key = os.environ.get("PIXABAY_API_KEY", "").strip()
    if not key:
        return [], ""
    ori = "&orientation=horizontal" if landscape else ""
    url = (
        f"https://pixabay.com/api/?key={urllib.parse.quote(key)}&q={urllib.parse.quote(q)}"
        f"&image_type=photo&safesearch=true&per_page=8{ori}"
    )
    ok, st, data = _fetch_json(url)
    if not ok or not data:
        return [], f"Pixabay error ({st})"
    out = []
    for h in data.get("hits") or []:
        thumb = h.get("webformatURL") or h.get("previewURL") or ""
        full = h.get("largeImageURL") or h.get("webformatURL") or ""
        if thumb and full:
            out.append({
                "src": "Pixabay",
                "thumb": thumb,
                "full": full,
                "fallback": h.get("webformatURL") or "",
                "w": int(h.get("imageWidth") or 0),
                "h": int(h.get("imageHeight") or 0),
                "title": str(h.get("tags") or q)[:90],
                "author": str(h.get("user") or "")[:50],
                "lic": "Pixabay Free",
            })
    return out, ""


def _search_pexels(q: str, landscape: bool) -> tuple[list[dict], str]:
    key = os.environ.get("PEXELS_API_KEY", "").strip()
    if not key:
        return [], ""
    ori = "&orientation=landscape" if landscape else ""
    url = f"https://api.pexels.com/v1/search?query={urllib.parse.quote(q)}&per_page=8{ori}"
    ok, st, data = _fetch_json(url, {"Authorization": key})
    if not ok or not data:
        return [], f"Pexels error ({st})"
    out = []
    for ph in data.get("photos") or []:
        src = ph.get("src") or {}
        thumb = src.get("medium") or src.get("large") or ""
        full = src.get("large2x") or src.get("large") or src.get("original") or ""
        if thumb and full:
            out.append({
                "src": "Pexels",
                "thumb": thumb,
                "full": full,
                "fallback": src.get("medium") or "",
                "w": int(ph.get("width") or 0),
                "h": int(ph.get("height") or 0),
                "title": str(ph.get("alt") or q)[:90],
                "author": str(ph.get("photographer") or "")[:50],
                "lic": "Pexels Free",
            })
    return out, ""


def _search_openverse(q: str, landscape: bool) -> tuple[list[dict], str]:
    asp = "&aspect_ratio=wide" if landscape else ""
    url = f"https://api.openverse.org/v1/images/?q={urllib.parse.quote(q)}&page_size=10&mature=false{asp}"
    ok, st, data = _fetch_json(url)
    if not ok or not data:
        return [], ("Openverse rate-limited (429)" if st == 429 else "")
    out = []
    for x in data.get("results") or []:
        u = str(x.get("url") or "")
        if not u or u.lower().endswith(".svg") or ".svg?" in u.lower():
            continue
        w = int(x.get("width") or 0)
        h = int(x.get("height") or 0)
        if w and w < 420:
            continue
        out.append({
            "src": "Openverse",
            "thumb": x.get("thumbnail") or u,
            "full": u,
            "fallback": x.get("thumbnail") or "",
            "w": w,
            "h": h,
            "title": str(x.get("title") or q)[:90],
            "author": str(x.get("creator") or x.get("source") or "")[:50],
            "lic": "CC-" + str(x.get("license") or "by").upper(),
        })
    return out[:8], ""


def _search_wikimedia(q: str, landscape: bool) -> tuple[list[dict], str]:
    def _query(qs: str) -> list[dict]:
        url = (
            "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6"
            f"&gsrsearch={urllib.parse.quote(qs)}&gsrlimit=12&prop=imageinfo&iiprop=url|size|mime"
            "&iiurlwidth=1280&format=json"
        )
        ok, _, data = _fetch_json(url)
        if not ok or not data:
            return []
        pages = ((data.get("query") or {}).get("pages") or {}).values()
        res = []
        for pg in pages:
            ii = (pg.get("imageinfo") or [{}])[0]
            mime = str(ii.get("mime") or "").lower()
            w = int(ii.get("width") or 0)
            h = int(ii.get("height") or 0)
            if mime not in ("image/jpeg", "image/png", "image/webp") or w < 450:
                continue
            thumb = ii.get("thumburl") or ii.get("url") or ""
            if not thumb:
                continue
            title = str(pg.get("title") or "")
            if title.lower().startswith("file:"):
                title = title[5:]
            title = title.rsplit(".", 1)[0].replace("_", " ")[:90]
            res.append({
                "src": "Wikimedia",
                "thumb": thumb,
                "full": thumb,
                "fallback": ii.get("url") or "",
                "w": w,
                "h": h,
                "title": title,
                "author": "Wikimedia Commons",
                "lic": "CC / Public",
            })
        if landscape:
            res.sort(key=lambda x: (0 if x["w"] >= x["h"] else 1, -x["w"]))
        return res[:8]

    items = _query(q)
    words = q.split()
    if not items and len(words) > 2:
        items = _query(" ".join(words[:2]))
    return items, ""


def search_photos(query: str, source: str = "all", landscape: bool = True, limit: int = 12) -> dict:
    load_dotenv_if_any()
    q = " ".join(str(query or "").split()).strip()
    if not q:
        raise ValueError("Search query cannot be empty.")

    runners = []
    if source in ("all", "unsplash"):
        runners.append(("unsplash", _search_unsplash))
    if source in ("all", "pixabay"):
        runners.append(("pixabay", _search_pixabay))
    if source in ("all", "pexels"):
        runners.append(("pexels", _search_pexels))
    if source in ("all", "openverse"):
        runners.append(("openverse", _search_openverse))
    if source in ("all", "wikimedia"):
        runners.append(("wikimedia", _search_wikimedia))

    buckets: dict[str, list[dict]] = {}
    warns: list[str] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(runners) or 1) as ex:
        futs = {ex.submit(fn, q, landscape): name for name, fn in runners}
        for fut in concurrent.futures.as_completed(futs):
            name = futs[fut]
            try:
                items, warn = fut.result()
                buckets[name] = items
                if warn:
                    warns.append(warn)
            except Exception as e:
                buckets[name] = []
                warns.append(f"{name}: {e}")

    order = ["unsplash", "pixabay", "pexels", "openverse", "wikimedia"]
    ordered_buckets = [buckets.get(k, []) for k in order if k in buckets]
    merged: list[dict] = []
    seen: set[str] = set()
    max_len = max((len(b) for b in ordered_buckets), default=0)
    for i in range(max_len):
        for b in ordered_buckets:
            if i < len(b):
                it = b[i]
                if it["full"] not in seen:
                    seen.add(it["full"])
                    merged.append(it)
                    if len(merged) >= limit:
                        break
        if len(merged) >= limit:
            break

    return {
        "ok": True,
        "query": q,
        "sources_enabled": {
            "unsplash": bool(os.environ.get("UNSPLASH_ACCESS_KEY")),
            "pixabay": bool(os.environ.get("PIXABAY_API_KEY")),
            "pexels": bool(os.environ.get("PEXELS_API_KEY")),
            "openverse": True,
            "wikimedia": True,
        },
        "items": merged,
        "warns": warns,
    }


def download_and_save(
    urls: list[str],
    asset_id: str,
    out_dir: str | Path = ANH_DIR,
    kind: str = "auto",
    do_matte: bool = False,
) -> Path:
    last_err = "No candidate URLs"
    for url in urls:
        u = str(url or "").strip()
        if not u.startswith(("https://", "http://")):
            continue
        req = urllib.request.Request(
            u,
            headers={"User-Agent": UA, "Accept": "image/webp,image/jpeg,image/png,image/*;q=0.8"},
        )
        try:
            with urllib.request.urlopen(req, timeout=12.0) as resp:
                ct = str(resp.headers.get("Content-Type") or "").lower()
                if "svg" in ct or ("image/" not in ct and not any(u.lower().endswith(e) for e in (".jpg", ".jpeg", ".png", ".webp"))):
                    last_err = f"Unsupported content-type: {ct}"
                    continue
                data = resp.read()
                if len(data) < 600 or len(data) > 12_000_000:
                    last_err = f"Unexpected image size: {len(data)} bytes"
                    continue
                with tempfile.NamedTemporaryFile(suffix=".img", delete=False) as tf:
                    tf.write(data)
                    tmp = Path(tf.name)
                try:
                    return process_image(tmp, asset_id, out_dir=out_dir, kind=kind, do_matte=do_matte)
                finally:
                    tmp.unlink(missing_ok=True)
        except Exception as e:
            last_err = str(e)
    raise RuntimeError(f"Failed to download image for @{asset_id}: {last_err}")


def main() -> int:
    configure_utf8()
    ap = argparse.ArgumentParser(description="Search & fetch real photos into the skill asset library.")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_s = sub.add_parser("search", help="Search photos and print JSON results")
    p_s.add_argument("query", help="Concise English keywords (2-4 words work best)")
    p_s.add_argument("--source", choices=["all", "unsplash", "pixabay", "pexels", "openverse", "wikimedia"], default="all")
    p_s.add_argument("--orientation", choices=["landscape", "any"], default="landscape")
    p_s.add_argument("--limit", type=int, default=8)

    p_f = sub.add_parser("fetch", help="Search and automatically download the best matching photo")
    p_f.add_argument("query", help="Concise English keywords (2-4 words work best)")
    p_f.add_argument("--id", required=True, help="Target asset ID (e.g. tranh_ban_lam_viec)")
    p_f.add_argument("--source", choices=["all", "unsplash", "pixabay", "pexels", "openverse", "wikimedia"], default="all")
    p_f.add_argument("--kind", choices=["auto", "tranh", "vat"], default="auto")
    p_f.add_argument("--matte", action="store_true", help="Apply white background removal (for vat cutouts)")
    p_f.add_argument("--out-dir", default=str(ANH_DIR))

    p_d = sub.add_parser("download", help="Download a specific image URL and save as WebP asset")
    p_d.add_argument("url", help="Direct HTTPS image URL")
    p_d.add_argument("--fallback", default="", help="Fallback image URL")
    p_d.add_argument("--id", required=True, help="Target asset ID")
    p_d.add_argument("--kind", choices=["auto", "tranh", "vat"], default="auto")
    p_d.add_argument("--matte", action="store_true", help="Apply white background removal")
    p_d.add_argument("--out-dir", default=str(ANH_DIR))

    args = ap.parse_args()

    if args.cmd == "search":
        res = search_photos(args.query, source=args.source, landscape=(args.orientation == "landscape"), limit=args.limit)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0

    if args.cmd == "fetch":
        aid = normalize_id(args.id)
        is_sc = (args.kind == "tranh") or (args.kind == "auto" and is_full_scene_id(aid))
        res = search_photos(args.query, source=args.source, landscape=is_sc, limit=8)
        items = res.get("items") or []
        if not items:
            print(json.dumps({"ok": False, "error": f"No photos found for query {args.query!r}", "warns": res.get("warns", [])}, ensure_ascii=False))
            return 1
        last_err = ""
        for it in items:
            try:
                dest = download_and_save(
                    [it["full"], it.get("fallback") or "", it.get("thumb") or ""],
                    aid,
                    out_dir=args.out_dir,
                    kind=args.kind,
                    do_matte=args.matte,
                )
                print(json.dumps({
                    "ok": True,
                    "id": aid,
                    "file": str(dest),
                    "source": it["src"],
                    "license": it["lic"],
                    "title": it["title"],
                    "bytes": dest.stat().st_size,
                }, ensure_ascii=False))
                return 0
            except Exception as e:
                last_err = str(e)
        print(json.dumps({"ok": False, "error": last_err}, ensure_ascii=False))
        return 1

    if args.cmd == "download":
        aid = normalize_id(args.id)
        dest = download_and_save(
            [args.url, args.fallback],
            aid,
            out_dir=args.out_dir,
            kind=args.kind,
            do_matte=args.matte,
        )
        print(json.dumps({"ok": True, "id": aid, "file": str(dest), "bytes": dest.stat().st_size}, ensure_ascii=False))
        return 0

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
