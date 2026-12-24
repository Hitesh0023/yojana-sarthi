import json
from pathlib import Path
import traceback

BASE_DIR = Path(__file__).resolve().parents[1]

RAW_FILE = (
    BASE_DIR
    / "data"
    / "raw"
    / "maharashtra"
    / "maharashtra_schemes_complete.json"
)

OUTPUT_FILE = (
    BASE_DIR
    / "data"
    / "cleaned"
    / "maharashtra"
    / "schemes_cleaned.json"
)

OUTPUT_FILE.parent.mkdir(
    parents=True,
    exist_ok=True
)


def safe_get(obj, *keys, default=None):
    """Safely navigate nested dictionaries."""
    for key in keys:
        if obj is None:
            return default
        obj = obj.get(key)
    return obj if obj is not None else default


def labels(items):
    if not items:
        return []
    return [
        item.get("label", "")
        for item in items
        if isinstance(item, dict)
    ]


def clean_scheme(record):

    data = record.get("data", {})
    en = data.get("en", {})

    basic = en.get("basicDetails", {})
    content = en.get("schemeContent", {})
    eligibility = en.get("eligibilityCriteria", {})
    application = en.get("applicationProcess", [])
    definitions = en.get("schemeDefinitions", [])

    metadata = {
        "scheme_id": safe_get(data, "_id", default=""),

        # MyScheme doesn't expose a separate scheme_code
        "scheme_code": basic.get("schemeShortTitle", ""),
        "scheme_name": basic.get("schemeName", ""),
        "short_title": basic.get("schemeShortTitle", ""),
        "implementing_agency": basic.get("implementingAgency", ""),
        "department": safe_get(basic, "nodalDepartmentName", "label"),
        "ministry": safe_get(basic, "nodalMinistryName", "label"),
        "level": safe_get(basic, "level", "label"),
        "scheme_type": safe_get(basic, "schemeType", "label"),
        "categories": labels(basic.get("schemeCategory")),
        "subcategories": labels(basic.get("schemeSubCategory")),
        "beneficiaries": labels(basic.get("targetBeneficiaries")),
        "tags": basic.get("tags", []),
        "benefit_type": safe_get(
            content,
            "benefitTypes",
            "label"
        ),
        "open_date": basic.get("schemeOpenDate"),
        "close_date": basic.get("schemeCloseDate"),
        "state": safe_get(basic, "state", "label"),
        "source": "MyScheme",
        "source_url": f"https://www.myscheme.gov.in/schemes/{safe_get(data, 'slug', default='')}"
    }

    sections = {

        "Brief Description": content.get("briefDescription", ""),

        "Description": content.get("detailedDescription_md", ""),

        "Benefits": content.get("benefits_md", ""),

        "Eligibility": eligibility.get("eligibilityDescription_md", ""),

        "Exclusions": "\n".join(
            str(item)
            if not isinstance(item, dict)
            else json.dumps(item, ensure_ascii=False)
            for item in content.get("exclusions", [])
        ),

        "Application Process": "\n\n".join(
            step.get("process_md", "") if isinstance(step, dict) else str(step)
            for step in application
            if (isinstance(step, dict) and step.get("process_md")) or isinstance(step, str)
        ),

        "Application URL": "\n".join(
            step.get("url", "")
            for step in application
            if isinstance(step, dict) and step.get("url")
        ),

        "Definitions": "\n\n".join(
            f"{d.get('name','')}\n{d.get('definitions_md','')}" if isinstance(d, dict) else str(d)
            for d in definitions
            if d
        ),

        "References": "\n".join(
            f"{r.get('title','')} : {r.get('url','')}" if isinstance(r, dict) else str(r)
            for r in (content.get("references") or [])
            if r
        )
    }

    # Remove empty sections
    sections = {
        key: value
        for key, value in sections.items()
        if value
    }

    return {
        "slug": safe_get(data, "slug", default=""),
        "title": basic.get("schemeName", ""),
        "metadata": metadata,
        "sections": sections
    }


def main():
    with open(RAW_FILE, "r", encoding="utf-8") as f:
        raw = json.load(f)

    cleaned = []

    for record in raw:
        try:
            cleaned.append(clean_scheme(record))

        except Exception:

            traceback.print_exc()

    # Merge curated flagship Maharashtra & MahaDBT 2.0 schemes (deduplicated by slug / lowercase title)
    curated_file = BASE_DIR / "data" / "raw" / "maharashtra" / "maharashtra_flagship_curated.json"
    if curated_file.exists():
        try:
            with open(curated_file, "r", encoding="utf-8") as cf:
                curated = json.load(cf)
            seen_slugs = {item.get("slug", "").lower() for item in cleaned if item.get("slug")}
            seen_titles = {item.get("title", "").strip().lower() for item in cleaned if item.get("title")}
            added = 0
            for item in curated:
                sl = item.get("slug", "").lower()
                tl = item.get("title", "").strip().lower()
                if (sl and sl in seen_slugs) or (tl and tl in seen_titles):
                    continue
                cleaned.append(item)
                if sl:
                    seen_slugs.add(sl)
                if tl:
                    seen_titles.add(tl)
                added += 1
            print(f"Merged {added} curated flagship Maharashtra schemes.")
        except Exception:
            traceback.print_exc()

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(cleaned, f, indent=2, ensure_ascii=False)

    print("=" * 50)
    print(f"Total schemes : {len(cleaned)}")
    print(f"Saved to      : {OUTPUT_FILE}")
    print("=" * 50)


if __name__ == "__main__":
    main()