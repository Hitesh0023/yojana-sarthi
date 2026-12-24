from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from deep_translator import GoogleTranslator
import requests

router = APIRouter(prefix="/api/translate", tags=["translate"])

class TranslationRequest(BaseModel):
    text: str
    target_lang: str  # "en", "hi", "mr"

@router.post("/")
def translate_text(request: TranslationRequest):
    lang_map = {
        "english": "en",
        "hindi": "hi",
        "marathi": "mr",
        "en": "en",
        "hi": "hi",
        "mr": "mr"
    }
    target = lang_map.get(request.target_lang.lower(), "en")

    try:
        translated = GoogleTranslator(source='auto', target=target).translate(request.text)
        return {"translated_text": translated}
    except Exception as primary_err:
        # Fallback to the public translate_a endpoint used by api/translate.js when deep-translator is rate-limited
        try:
            resp = requests.get(
                "https://translate.googleapis.com/translate_a/single",
                params={"client": "gtx", "sl": "auto", "tl": target, "dt": "t", "q": request.text},
                timeout=10,
            )
            resp.raise_for_status()
            data = resp.json()
            translated = "".join(item[0] for item in data[0] if item and item[0])
            return {"translated_text": translated}
        except Exception as fallback_err:
            raise HTTPException(
                status_code=500,
                detail=f"Translation failed: {primary_err}; fallback failed: {fallback_err}"
            )
