import json
import time
from pathlib import Path
import requests

# "maharashtra_and_central" fetches all Maharashtra state schemes + all Central / All-India schemes
DOWNLOAD_MODE = "maharashtra_and_central"

URL = "https://api.myscheme.gov.in/search/v6/schemes"

HEADERS = {
    "accept": "application/json, text/plain, */*",
    "origin": "https://www.myscheme.gov.in",
    "referer": "https://www.myscheme.gov.in/",
    "user-agent": "Mozilla/5.0",
    "x-api-key": "tYTy5eEhlu9rFjyxuCr7ra7ACp4dv1RH8gWuHTDc"
}

if DOWNLOAD_MODE == "maharashtra_and_central":
    FILTER_SETS = [
        ("Maharashtra State", [{"identifier": "beneficiaryState", "value": "Maharashtra"}]),
        ("All-India / Central (beneficiaryState=All)", [{"identifier": "beneficiaryState", "value": "All"}]),
        ("Central Level (level=Central)", [{"identifier": "level", "value": "Central"}]),
    ]
elif DOWNLOAD_MODE == "maharashtra":
    FILTER_SETS = [
        ("Maharashtra State", [{"identifier": "beneficiaryState", "value": "Maharashtra"}]),
    ]
else:
    FILTER_SETS = [
        ("All-India", [{"identifier": "beneficiaryState", "value": "All"}]),
    ]


def fetch_filter_set(label, flt):
    q = json.dumps(flt)
    items_collected = []
    offset = 0
    size = 50
    while True:
        params = {
            "lang": "en",
            "q": q,
            "keyword": "",
            "sort": "",
            "from": offset,
            "size": size
        }
        try:
            r = requests.get(URL, headers=HEADERS, params=params, timeout=30)
            r.raise_for_status()
            data = r.json()
            items = data.get("data", {}).get("hits", {}).get("items", [])
            if not items:
                break
            items_collected.extend(items)
            total = data.get("data", {}).get("summary", {}).get("total", len(items_collected))
            print(f"[{label}] Downloaded {len(items_collected)} / {total} schemes")
            offset += len(items)
            if offset >= total:
                break
            time.sleep(0.15)
        except Exception as e:
            print(f"[{label}] Error at offset {offset}: {e}")
            break
    return items_collected


def main():
    by_slug = {}
    for label, flt in FILTER_SETS:
        items = fetch_filter_set(label, flt)
        added = 0
        for item in items:
            slug = (item.get("fields") or {}).get("slug") or item.get("id")
            if not slug:
                continue
            if slug not in by_slug:
                by_slug[slug] = item
                added += 1
        print(f"[{label}] Added {added} unique new schemes (running total: {len(by_slug)})")

    all_schemes = list(by_slug.values())

    BASE_DIR = Path(__file__).resolve().parents[1]
    OUTPUT_FILE = BASE_DIR / "data" / "raw" / "maharashtra" / "maharashtra_schemes.json"
    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(all_schemes, f, indent=2, ensure_ascii=False)

    print("\n======================================")
    print(f"Total unique schemes: {len(all_schemes)}")
    print(f"Saved -> {OUTPUT_FILE}")
    print("======================================")


if __name__ == "__main__":
    main()
