import base64
import json
import re
import requests
from pydantic import ValidationError
from app.config import Config
from app.schemas.plan_schemas import AIPlanOutputSchema, sanitize_text


JSON_CONTENT_TYPE = "application/json"


class AIServiceError(Exception):
    pass


def _extract_json(raw_text: str) -> dict:
    cleaned = raw_text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    if cleaned.endswith("```"):
        cleaned = cleaned[:-3].rstrip()
    return json.loads(cleaned)


def _call_openrouter(prompt_text: str, temperature: float = 0.25) -> str:
    api_key = Config.GEMINI_API_KEY
    res = requests.post(
        "https://openrouter.ai/api/v1/chat/completions",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": JSON_CONTENT_TYPE,
        },
        json={
            "model": "openrouter/free",
            "temperature": temperature,
            "max_tokens": 3200,
            "messages": [{"role": "user", "content": prompt_text}],
        },
        timeout=45,
    )
    if not res.ok:
        raise AIServiceError(f"AI service returned status {res.status_code}. Please try again.")
    data = res.json()
    text = (data.get("choices") or [{}])[0].get("message", {}).get("content", "")
    if not text:
        raise AIServiceError("AI service returned an empty response. Please try again.")
    return text


def _call_gemini(parts: list, temperature: float = 0.25) -> str:
    api_key = Config.GEMINI_API_KEY
    if not api_key:
        raise AIServiceError("AI service is not configured on the server.")

    if api_key.startswith("sk-or-"):
        has_audio = any("inlineData" in p for p in parts if isinstance(p, dict))
        if has_audio:
            raise AIServiceError("Audio transcription requires a Google Gemini API key (AIza...) or typed/keyboard-dictated instructions.")
        text_prompt = "\n".join(p["text"] for p in parts if isinstance(p, dict) and "text" in p)
        return _call_openrouter(text_prompt, temperature=temperature)

    model = Config.GEMINI_MODEL or "gemini-2.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

    res = requests.post(
        url,
        headers={
            "Content-Type": JSON_CONTENT_TYPE,
            "x-goog-api-key": api_key,
        },
        json={
            "contents": [{"parts": parts}],
            "generationConfig": {
                "temperature": temperature,
                "maxOutputTokens": 3200,
                "responseMimeType": "application/json",
            },
            "safetySettings": [
                {"category": "HARM_CATEGORY_DANGEROUS_CONTENT", "threshold": "BLOCK_MEDIUM_AND_ABOVE"},
                {"category": "HARM_CATEGORY_HARASSMENT", "threshold": "BLOCK_MEDIUM_AND_ABOVE"},
            ],
        },
        timeout=45,
    )

    if not res.ok:
        raise AIServiceError(f"AI service returned status {res.status_code}. Please try again.")

    data = res.json()
    text = (
        data.get("candidates", [{}])[0]
        .get("content", {})
        .get("parts", [{}])[0]
        .get("text", "")
    )
    if not text:
        raise AIServiceError("AI service returned an empty response. Please try again.")
    return text


def transcribe_audio(audio_bytes: bytes, mime_type: str) -> str:
    if not audio_bytes:
        raise AIServiceError("Audio file is empty.")

    b64 = base64.b64encode(audio_bytes).decode("ascii")
    prompt = (
        "Listen carefully to this physiotherapist's spoken exercise instructions "
        "(it may be in Urdu, English, or mixed Urdu and English). "
        "Transcribe the spoken instructions accurately and clearly. "
        'Return ONLY JSON: {"transcript": "..."}'
    )
    raw = _call_gemini(
        [
            {"text": prompt},
            {"inlineData": {"mimeType": mime_type, "data": b64}},
        ],
        temperature=0.1,
    )
    try:
        parsed = _extract_json(raw)
        transcript = sanitize_text(str(parsed.get("transcript", "")), 5000)
    except Exception:
        transcript = sanitize_text(raw, 5000)

    if len(transcript) < 5:
        raise AIServiceError("Could not clearly hear instructions in the audio. Please try again.")
    return transcript


def generate_rehab_plan(patient_name: str, body_area: str, instructions: str) -> AIPlanOutputSchema:
    prompt = f"""You are FizioAI, a safe physiotherapy home-care assistant in Pakistan.
Convert the physiotherapist's instructions below into a simple home exercise plan that an elderly or village patient can easily understand.

RULES:
- NEVER give a medical diagnosis.
- Use very simple, warm everyday Urdu (آسان روزمرہ اردو) and very simple English.
- ALWAYS include a clear pain stop rule ("stop immediately if sharp or increasing pain occurs") in both precautions AND on every single exercise.
- Extract or structure the prescribed exercises with realistic sets, reps, and hold_seconds.
- Create a 7-day schedule (Day 1..Day 7, Mon..Sun).

<PHYSIO_INSTRUCTIONS>
{instructions}
</PHYSIO_INSTRUCTIONS>

Patient Name: {patient_name}
Body Area: {body_area}

Return ONLY valid JSON matching this exact structure:
{{
  "urdu_simple": "آسان اردو میں مکمل ہدایات",
  "english_simple": "Simple step-by-step English instructions",
  "precautions_urdu": "اگر تیز یا بڑھتا ہوا درد ہو تو فوراً ورزش روک دیں۔ یہ تشخیص نہیں ہے، ڈاکٹر سے مشورہ کریں۔",
  "precautions_english": "Not a medical diagnosis. Stop immediately if sharp or increasing pain occurs.",
  "exercises": [
    {{
      "sort_order": 0,
      "title": "Exercise Name",
      "title_ur": "ورزش کا آسان اردو نام",
      "steps_en": "Simple step by step in English",
      "steps_ur": "آسان اردو میں قدم بہ قدم طریقہ",
      "sets": 3,
      "reps": 10,
      "hold_seconds": 5,
      "time_of_day": "Morning",
      "pain_warning_en": "Stop immediately if sharp pain occurs.",
      "pain_warning_ur": "اگر تیز درد ہو تو فوراً رک جائیں۔",
      "exercise_slug": "heel-slides"
    }}
  ],
  "schedule": [
    {{"day": "Day 1", "label": "Mon", "exercises": "Heel Slides (10x3)", "duration": "15 min"}}
  ]
}}"""

    last_error = None
    for attempt in range(2):
        raw = _call_gemini([{"text": prompt}], temperature=0.2 if attempt == 0 else 0.1)
        try:
            parsed = _extract_json(raw)
            validated = AIPlanOutputSchema.model_validate(parsed)
            return validated
        except (ValidationError, ValueError) as exc:
            last_error = exc
            continue

    raise AIServiceError(f"AI output could not be validated ({type(last_error).__name__}). Please retry.")
