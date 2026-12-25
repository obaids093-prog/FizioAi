import base64
import json
import logging
import re
import time
import requests
from pydantic import ValidationError
from app.config import Config
from app.schemas.plan_schemas import AIPlanOutputSchema, sanitize_text

logger = logging.getLogger(__name__)

JSON_CONTENT_TYPE = "application/json"

GEMINI_PLAN_RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "needs_clarification": {"type": "BOOLEAN"},
        "clarification_message": {"type": "STRING"},
        "urdu_simple": {"type": "STRING"},
        "english_simple": {"type": "STRING"},
        "precautions_urdu": {"type": "STRING"},
        "precautions_english": {"type": "STRING"},
        "exercises": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "sort_order": {"type": "INTEGER"},
                    "title": {"type": "STRING"},
                    "title_ur": {"type": "STRING"},
                    "steps_en": {"type": "STRING"},
                    "steps_ur": {"type": "STRING"},
                    "sets": {"type": "INTEGER"},
                    "reps": {"type": "INTEGER"},
                    "hold_seconds": {"type": "INTEGER"},
                    "time_of_day": {"type": "STRING"},
                    "pain_warning_en": {"type": "STRING"},
                    "pain_warning_ur": {"type": "STRING"},
                    "exercise_slug": {"type": "STRING"},
                },
                "required": [
                    "sort_order",
                    "title",
                    "title_ur",
                    "steps_en",
                    "steps_ur",
                    "sets",
                    "reps",
                    "hold_seconds",
                    "time_of_day",
                    "pain_warning_en",
                    "pain_warning_ur",
                ],
            },
        },
        "schedule": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "day": {"type": "STRING"},
                    "label": {"type": "STRING"},
                    "exercises": {"type": "STRING"},
                    "duration": {"type": "STRING"},
                },
                "required": ["day", "label", "exercises", "duration"],
            },
        },
    },
    "required": ["needs_clarification"],
}


class AIServiceError(Exception):
    def __init__(self, message: str, code: str = "AI_ERROR", status_code: int = 502):
        super().__init__(message)
        self.code = code
        self.status_code = status_code


def _extract_json(raw_text: str) -> dict:
    cleaned = raw_text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    if cleaned.endswith("```"):
        cleaned = cleaned[:-3].rstrip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end > start:
            return json.loads(cleaned[start : end + 1])
        raise


FALLBACK_GEMINI_MODEL = "gemini-2.5-flash-lite"

OPENROUTER_FREE_MODELS = [
    ("nvidia/nemotron-3.5-super-vl:free", {"enabled": False}),
    ("nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", {"enabled": False}),
    ("openrouter/free", {"effort": "minimal", "exclude": True}),
]


def _call_openrouter(prompt_text: str, temperature: float = 0.25) -> str:
    api_key = Config.GEMINI_API_KEY
    last_err = None

    for idx, (model_id, reasoning_cfg) in enumerate(OPENROUTER_FREE_MODELS):
        if idx > 0:
            time.sleep(0.5)

        try:
            res = requests.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": JSON_CONTENT_TYPE,
                },
                json={
                    "model": model_id,
                    "temperature": temperature,
                    "max_tokens": 2600,
                    "reasoning": reasoning_cfg,
                    "messages": [{"role": "user", "content": prompt_text}],
                },
                timeout=25,
            )
        except requests.RequestException as exc:
            logger.warning("OpenRouter (%s) network/timeout error: %s", model_id, type(exc).__name__)
            last_err = AIServiceError(
                "AI service timed out (code AI_TIMEOUT). Please try again.",
                code="AI_TIMEOUT",
                status_code=504,
            )
            continue

        if res.status_code == 429:
            logger.warning("OpenRouter (%s) rate limit (429)", model_id)
            last_err = AIServiceError(
                "AI is busy, try again in a minute (code 429)",
                code="RATE_LIMITED",
                status_code=429,
            )
            continue

        if not res.ok:
            logger.warning("OpenRouter (%s) HTTP %s: %s", model_id, res.status_code, res.text[:300])
            last_err = AIServiceError(
                f"AI service error (code {res.status_code}). Please try again.",
                code="AI_HTTP_ERROR",
                status_code=502,
            )
            continue

        data = res.json()
        choice = (data.get("choices") or [{}])[0]
        finish_reason = choice.get("finish_reason")
        logger.info("OpenRouter model=%s finish_reason=%s", data.get("model") or model_id, finish_reason)

        if finish_reason == "content_filter":
            raise AIServiceError(
                "Instruction was blocked by AI safety filter. Please rephrase (code SAFETY_BLOCKED).",
                code="SAFETY_BLOCKED",
                status_code=422,
            )

        text = (choice.get("message") or {}).get("content") or ""
        if finish_reason == "length" and not text.strip():
            last_err = AIServiceError(
                "AI response hit token limit before completing (code MAX_TOKENS). Please try again.",
                code="MAX_TOKENS",
                status_code=502,
            )
            continue

        if not text.strip():
            last_err = AIServiceError(
                "AI returned an empty response (code EMPTY_RESPONSE). Please try again.",
                code="EMPTY_RESPONSE",
                status_code=502,
            )
            continue

        return text

    raise last_err or AIServiceError(
        "AI returned an empty response (code EMPTY_RESPONSE). Please try again.",
        code="EMPTY_RESPONSE",
        status_code=502,
    )


def _call_gemini_model(
    model: str,
    api_key: str,
    parts: list,
    temperature: float = 0.25,
    response_schema: dict | None = None,
    max_attempts: int = 2,
) -> str:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

    gen_config = {
        "temperature": temperature,
        "maxOutputTokens": 4096,
        "responseMimeType": "application/json",
        "thinkingConfig": {"thinkingBudget": 0},
    }
    if response_schema is not None:
        gen_config["responseSchema"] = response_schema

    last_err = None
    for attempt in range(max_attempts):
        if attempt > 0:
            time.sleep(1.5 * attempt)

        try:
            res = requests.post(
                url,
                headers={
                    "Content-Type": JSON_CONTENT_TYPE,
                    "x-goog-api-key": api_key,
                },
                json={
                    "contents": [{"parts": parts}],
                    "generationConfig": gen_config,
                    "safetySettings": [
                        {"category": "HARM_CATEGORY_DANGEROUS_CONTENT", "threshold": "BLOCK_MEDIUM_AND_ABOVE"},
                        {"category": "HARM_CATEGORY_HARASSMENT", "threshold": "BLOCK_MEDIUM_AND_ABOVE"},
                    ],
                },
                timeout=35,
            )
        except requests.RequestException as exc:
            logger.warning("Gemini (%s) network/timeout error: %s", model, type(exc).__name__)
            last_err = AIServiceError(
                "AI service timed out (code AI_TIMEOUT). Please try again.",
                code="AI_TIMEOUT",
                status_code=504,
            )
            continue

        if res.status_code == 429:
            logger.warning("Gemini (%s) 429 rate limit on attempt %s", model, attempt + 1)
            last_err = AIServiceError(
                "AI is busy, try again in a minute (code 429)",
                code="RATE_LIMITED",
                status_code=429,
            )
            continue

        if not res.ok:
            logger.warning("Gemini (%s) HTTP %s: %s", model, res.status_code, res.text[:300])
            last_err = AIServiceError(
                f"AI service error (code {res.status_code}). Please try again.",
                code="AI_HTTP_ERROR",
                status_code=502,
            )
            continue

        data = res.json()
        prompt_feedback = data.get("promptFeedback") or {}
        candidates = data.get("candidates") or []
        candidate = candidates[0] if candidates else {}
        finish_reason = candidate.get("finishReason", "")

        logger.info("Gemini (%s) finishReason=%s promptFeedback=%s", model, finish_reason, prompt_feedback)

        if prompt_feedback.get("blockReason") or finish_reason == "SAFETY":
            raise AIServiceError(
                "The instruction was blocked by AI safety filters (code SAFETY_BLOCKED). Please rephrase clearly.",
                code="SAFETY_BLOCKED",
                status_code=422,
            )

        cand_parts = (candidate.get("content") or {}).get("parts") or []
        text = "".join(p.get("text", "") for p in cand_parts if isinstance(p, dict) and p.get("text"))

        if finish_reason == "MAX_TOKENS" and not text.strip():
            last_err = AIServiceError(
                "AI output exceeded max tokens (code MAX_TOKENS). Please shorten or simplify instructions.",
                code="MAX_TOKENS",
                status_code=502,
            )
            continue

        if not text.strip():
            last_err = AIServiceError(
                "AI returned an empty response (code EMPTY_RESPONSE). Please try again.",
                code="EMPTY_RESPONSE",
                status_code=502,
            )
            continue

        if finish_reason == "MAX_TOKENS":
            # Partial JSON might be truncated; retry once before failing
            try:
                _extract_json(text)
            except Exception:
                last_err = AIServiceError(
                    "AI output was cut off (code MAX_TOKENS). Please try again.",
                    code="MAX_TOKENS",
                    status_code=502,
                )
                continue

        return text

    raise last_err or AIServiceError(
        "AI returned an empty response (code EMPTY_RESPONSE). Please try again.",
        code="EMPTY_RESPONSE",
        status_code=502,
    )


def _call_gemini(parts: list, temperature: float = 0.25, response_schema: dict | None = None) -> str:
    api_key = Config.GEMINI_API_KEY
    if not api_key:
        raise AIServiceError("AI service is not configured on the server (code NOT_CONFIGURED).", code="NOT_CONFIGURED", status_code=503)

    if api_key.startswith("sk-or-"):
        has_audio = any("inlineData" in p for p in parts if isinstance(p, dict))
        if has_audio:
            raise AIServiceError(
                "Audio transcription requires a Google Gemini API key (AIza...) or typed/keyboard-dictated instructions.",
                code="AUDIO_NOT_SUPPORTED",
                status_code=400,
            )
        text_prompt = "\n".join(p["text"] for p in parts if isinstance(p, dict) and "text" in p)
        return _call_openrouter(text_prompt, temperature=temperature)

    model = Config.GEMINI_MODEL or "gemini-2.5-flash"
    try:
        return _call_gemini_model(model, api_key, parts, temperature=temperature, response_schema=response_schema, max_attempts=2)
    except AIServiceError as exc:
        if exc.code in ("EMPTY_RESPONSE", "RATE_LIMITED") and model != FALLBACK_GEMINI_MODEL:
            logger.warning("Primary model %s failed with %s; retrying once with %s", model, exc.code, FALLBACK_GEMINI_MODEL)
            return _call_gemini_model(
                FALLBACK_GEMINI_MODEL,
                api_key,
                parts,
                temperature=temperature,
                response_schema=response_schema,
                max_attempts=1,
            )
        raise


def transcribe_audio(audio_bytes: bytes, mime_type: str) -> str:
    if not audio_bytes:
        raise AIServiceError("Audio file is empty.", code="EMPTY_AUDIO", status_code=400)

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
        raise AIServiceError("Could not clearly hear instructions in the audio. Please try again.", code="EMPTY_TRANSCRIPT", status_code=422)
    return transcript


def generate_rehab_plan(patient_name: str, body_area: str, instructions: str) -> AIPlanOutputSchema:
    prompt = f"""You are FizioAI, a safe physiotherapy home-care assistant in Pakistan.
Convert the physiotherapist's instructions below into a structured home exercise plan that an elderly or village patient can easily understand.

RULES:
- NEVER give a medical diagnosis.
- If the physiotherapist's instruction is too vague to build specific exercises (for example, it does not mention any specific exercise/movement, reps, or how often to do it), DO NOT invent a generic paragraph. Instead, set "needs_clarification": true and provide a helpful "clarification_message" asking for more detail (for example: exercise name, reps/sets, hold seconds, and how often).
- When instructions have enough detail to build at least one exercise, set "needs_clarification": false and build a structured list of exercises.
- Use very simple, warm everyday Urdu (آسان روزمرہ اردو) and very simple English.
- For EVERY exercise:
  - Provide "title" (English) and "title_ur" (Urdu).
  - Provide "steps_ur" with EXACTLY 3 short numbered steps in Urdu (e.g. "1. ...\\n2. ...\\n3. ...").
  - Provide "steps_en" with 3 short numbered steps in English (e.g. "1. ...\\n2. ...\\n3. ...").
  - Provide realistic integer "sets", "reps", and "hold_seconds".
  - Provide "pain_warning_en" and "pain_warning_ur" ("stop immediately if sharp or increasing pain occurs").
- Create a 7-day schedule (Day 1..Day 7, Mon..Sun).

<PHYSIO_INSTRUCTIONS>
{instructions}
</PHYSIO_INSTRUCTIONS>

Patient Name: {patient_name}
Body Area: {body_area}

Return ONLY valid JSON matching this exact structure:
{{
  "needs_clarification": false,
  "clarification_message": "",
  "urdu_simple": "آسان اردو میں مکمل ہدایات",
  "english_simple": "Simple step-by-step English instructions",
  "precautions_urdu": "اگر تیز یا بڑھتا ہوا درد ہو تو فوراً ورزش روک دیں۔ یہ تشخیص نہیں ہے، ڈاکٹر سے مشورہ کریں۔",
  "precautions_english": "Not a medical diagnosis. Stop immediately if sharp or increasing pain occurs.",
  "exercises": [
    {{
      "sort_order": 0,
      "title": "Exercise Name",
      "title_ur": "ورزش کا آسان اردو نام",
      "steps_en": "1. Step one\\n2. Step two\\n3. Step three",
      "steps_ur": "1. پہلا قدم\\n2. دوسرا قدم\\n3. تیسرا قدم",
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
        raw = _call_gemini(
            [{"text": prompt}],
            temperature=0.2 if attempt == 0 else 0.1,
            response_schema=GEMINI_PLAN_RESPONSE_SCHEMA,
        )
        try:
            parsed = _extract_json(raw)
            if parsed.get("needs_clarification") is True:
                msg = sanitize_text(str(parsed.get("clarification_message") or ""), 600)
                if not msg:
                    msg = (
                        "Please provide more detail: exercise name, sets/reps, and how often to perform it."
                    )
                raise AIServiceError(msg, code="NEEDS_CLARIFICATION", status_code=422)
            validated = AIPlanOutputSchema.model_validate(parsed)
            return validated
        except AIServiceError:
            raise
        except (ValidationError, ValueError) as exc:
            logger.warning("AI plan validation failed on attempt %s: %s", attempt + 1, exc)
            last_error = exc
            continue

    raise AIServiceError(
        f"AI output could not be validated ({type(last_error).__name__}). Please retry.",
        code="VALIDATION_ERROR",
        status_code=502,
    )
