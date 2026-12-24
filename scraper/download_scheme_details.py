from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import time
from pathlib import Path
import requests

BASE_DIR = Path(__file__).resolve().parents[1]
SEARCH_FILE = BASE_DIR / "data" / "raw" / "maharashtra" / "maharashtra_schemes.json"
OUTPUT_FILE = BASE_DIR / "data" / "raw" / "maharashtra" / "maharashtra_schemes_complete.json"
OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)

HEADERS = {
    "accept": "application/json, text/plain, */*",
    "origin": "https://www.myscheme.gov.in",
    "referer": "https://www.myscheme.gov.in/",
    "user-agent": "Mozilla/5.0",
    "x-api-key": "tYTy5eEhlu9rFjyxuCr7ra7ACp4dv1RH8gWuHTDc"
}

DETAIL_URL = "https://api.myscheme.gov.in/schemes/v6/public/schemes"


def fetch_detail(slug):
    for attempt in range(3):
        try:
            r = requests.get(
                DETAIL_URL,
                headers=HEADERS,
                params={"slug": slug, "lang": "en"},
                timeout=25
            )
            if r.status_code == 200:
                return slug, r.json(), None
            if r.status_code in (429, 500, 502, 503, 504):
                time.sleep(1.0 * (attempt + 1))
                continue
            return slug, None, f"HTTP {r.status_code}"
        except Exception as e:
            if attempt == 2:
                return slug, None, str(e)
            time.sleep(1.0 * (attempt + 1))
    return slug, None, "Max retries exceeded"


def main():
    with open(SEARCH_FILE, "r", encoding="utf-8") as f:
        schemes = json.load(f)

    # Reuse any already-downloaded records so incremental refreshes are fast
    existing = {}
    if OUTPUT_FILE.exists():
        try:
            with open(OUTPUT_FILE, "r", encoding="utf-8") as f:
                for rec in json.load(f):
                    s = (rec.get("data") or {}).get("slug") or rec.get("slug")
                    if s:
                        existing[s] = rec
            print(f"Loaded {len(existing)} already-downloaded scheme details.")
        except Exception as e:
            print(f"Could not read existing cache: {e}")

    slugs = []
    seen = set()
    for scheme in schemes:
        slug = (scheme.get("fields") or {}).get("slug")
        if slug and slug not in seen:
            seen.add(slug)
            slugs.append(slug)

    to_fetch = [s for s in slugs if s not in existing]
    print(f"Total target slugs: {len(slugs)} | Cached: {len(slugs) - len(to_fetch)} | To fetch: {len(to_fetch)}")

    failed = []
    completed = 0
    if to_fetch:
        with ThreadPoolExecutor(max_workers=8) as executor:
            futures = {executor.submit(fetch_detail, slug): slug for slug in to_fetch}
            for fut in as_completed(futures):
                slug, payload, err = fut.result()
                completed += 1
                if payload:
                    existing[slug] = payload
                else:
                    failed.append((slug, err))
                if completed % 50 == 0 or completed == len(to_fetch):
                    print(f"Progress: {completed}/{len(to_fetch)} fetched (total cached: {len(existing)}, failed: {len(failed)})")

    results = [existing[s] for s in slugs if s in existing]
    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)

    print(f"\nSaved {len(results)} complete schemes -> {OUTPUT_FILE}")
    if failed:
        print(f"Failed ({len(failed)}): {failed[:10]}")


if __name__ == "__main__":
    main()
