import html
import re
from fastapi import APIRouter, HTTPException
from schemas import ChatRequest, ChatResponse
from rag.rag_pipeline import RAGPipeline

router = APIRouter(
    prefix="/chat",
    tags=["Chat"]
)

pipeline = RAGPipeline()


def _extract_profile_from_query(query: str) -> dict:
    def grab(pattern: str, default: str = "Not specified") -> str:
        match = re.search(pattern, query, re.IGNORECASE)
        if not match:
            return default
        value = match.group(1).strip(" ,.;]")
        return value if value and value.lower() not in {"all", "n/a", "information not available"} else default

    return {
        "state": grab(r"State:\s*([^,\n\]]+)", "Maharashtra"),
        "district": grab(r"District:\s*([^,\n\]]+)"),
        "age": grab(r"Age[:\s]+(\d{1,3}(?:\s*years?\s*old)?|[^\n,\]]+)"),
        "gender": grab(r"Gender:\s*([^,\n\]]+)"),
        "occupation": grab(r"Occupation:\s*([^,\n\]]+)"),
        "category": grab(r"Category:\s*([^,\n\]]+)"),
        "annual_income": grab(r"(?:Annual\s+)?Income[:\s]+((?:Rs\.?|₹)?\s*[\d.,]+(?:\s*lakhs?)?|[^\n,\]]+)"),
        "education": "Not specified",
        "disability": "Not specified",
        "marital_status": "Not specified",
        "farmer_type": "Not specified",
        "other_attributes": []
    }


def _clean_text(text: str) -> str:
    if not text:
        return ""
    s = html.unescape(html.unescape(str(text)))
    s = re.sub(r"<br\s*/?>", " ", s, flags=re.IGNORECASE)
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", s)
    s = re.sub(r"(?m)^\s*>\s*", "", s)
    s = re.sub(r"\s+>\s+", " — ", s)
    s = re.sub(r"(?m)^\s*[-*•]\s+", "", s)
    s = s.replace("**", "").replace("__", "").replace("*", "")
    return re.sub(r"\s+", " ", s).strip()


def _truncate(text: str, limit: int = 280) -> str:
    cleaned = _clean_text(text)
    if len(cleaned) <= limit:
        return cleaned
    return cleaned[:limit].rsplit(" ", 1)[0] + "..."


def _extract_url(sections: dict, metadata: dict) -> str:
    for candidate in (sections.get("Application URL", ""), metadata.get("source_url", "")):
        match = re.search(r"https?://[^\s)\]>]+", candidate or "")
        if match:
            return match.group(0)
    return "Information not available."


def _build_markdown_summary(result: dict, note: str | None = None) -> str:
    eligible = result.get("eligible") or []
    lines = []
    if eligible:
        lines.append(f"Here are **{len(eligible)} matching government schemes** for your query:\n")
        for idx, sch in enumerate(eligible[:5], start=1):
            name = sch.get("scheme_name") or "Scheme"
            level = sch.get("level") or "State"
            category = sch.get("schemeCategory") or "General Welfare"
            benefits = _truncate(sch.get("benefits") or sch.get("details") or "", 180)
            eligibility = _truncate(sch.get("eligibility") or "", 160)
            lines.append(f"### {idx}. {name}")
            lines.append(f"- **Category:** {category} ({level})")
            if benefits:
                lines.append(f"- **Benefits:** {benefits}")
            if eligibility and eligibility != "Information not available.":
                lines.append(f"- **Eligibility:** {eligibility}")
            url = sch.get("official_website") or ""
            if url.startswith("http"):
                lines.append(f"- **Portal:** [Official Website]({url})")
            lines.append("")
    else:
        lines.append("I couldn't find matching schemes in the database for your query. Try adding terms like farmer, student, scholarship, health, or women welfare.")

    if note:
        lines.append("---")
        lines.append(f"*{note}*")
    return "\n".join(lines).strip()


def _local_faiss_fallback(query: str, reason: str) -> dict:
    schemes = pipeline.retriever.retrieve(query)
    profile = _extract_profile_from_query(query)
    eligible = []
    sources = []

    for scheme in schemes:
        meta = scheme.get("metadata") or {}
        sections = scheme.get("sections") or {}
        categories = meta.get("categories") or ["General Welfare"]
        details = _truncate(
            sections.get("Brief Description")
            or sections.get("Description")
            or sections.get("Benefits")
            or "Refer to the official department portal for complete details.",
            300
        )
        benefits = _truncate(sections.get("Benefits") or "Refer to official scheme guidelines.", 320)
        eligibility = _truncate(sections.get("Eligibility") or "Refer to official scheme eligibility criteria.", 320)
        application = _truncate(sections.get("Application Process") or "Apply through the official portal or district office.", 320)
        official_url = _extract_url(sections, meta)
        score = float(scheme.get("score") or 0.0)

        eligible.append({
            "scheme_name": scheme.get("title") or "Untitled Scheme",
            "schemeCategory": categories[0] if categories else "General Welfare",
            "level": meta.get("level") or "State",
            "details": details,
            "benefits": benefits,
            "eligibility": eligibility,
            "documents": "Check the official scheme guidelines / Document Advisor for the complete list.",
            "application": application,
            "official_website": official_url,
            "passed_reasons": [
                f"Strong semantic match with your query (FAISS similarity {score:.2f}).",
                "Local retrieval matched this scheme directly from the Maharashtra schemes index."
            ]
        })
        sources.append({
            "title": scheme.get("title") or "Untitled Scheme",
            "department": meta.get("department"),
            "level": meta.get("level"),
            "beneficiaries": meta.get("beneficiaries"),
            "categories": meta.get("categories"),
            "score": score
        })

    note = (
        "Showing results from the local FAISS scheme index because the Gemini AI API key "
        "is currently unavailable or invalid. Add a valid GEMINI_API_KEY in .env to enable full AI eligibility reasoning."
    )
    result = {
        "citizen_profile": profile,
        "eligible": eligible,
        "ineligible": [],
        "query": query,
        "total_schemes": len(schemes),
        "sources": sources,
        "error": reason
    }
    result["response"] = _build_markdown_summary(result, note=note)
    return result


@router.post("/", response_model=ChatResponse)
def chat(request: ChatRequest):
    print("Received request")
    print(request.query)

    try:
        print("Calling pipeline...")
        result = pipeline.ask(request.query)
        print("Pipeline finished!")

        if not result.get("response"):
            result["response"] = _build_markdown_summary(result)

        return result

    except Exception as e:
        err_text = str(e)
        print("Gemini pipeline error, using local FAISS fallback:", err_text)
        if "API_KEY_INVALID" in err_text or "API key not valid" in err_text:
            reason = "Gemini API key invalid; served via local FAISS retrieval."
        else:
            reason = "Gemini unavailable; served via local FAISS retrieval."
        try:
            return _local_faiss_fallback(request.query, reason)
        except Exception as fallback_err:
            print("Fallback ERROR:", fallback_err)
            raise HTTPException(
                status_code=500,
                detail=str(fallback_err)
            )