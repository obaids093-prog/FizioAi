import html
import re
from typing import Any, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


ALLOWED_BODY_AREAS = {"knee", "back", "shoulder", "neck", "ankle", "wrist", "hip", "general"}


def sanitize_text(value: str, max_len: int = 4000) -> str:
    if not isinstance(value, str):
        return ""
    # Strip HTML tags, control chars (keep newline/tab), and javascript: URIs
    cleaned = re.sub(r"<[^>]*>", "", value)
    cleaned = re.sub(r"javascript\s*:", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", cleaned)
    cleaned = html.unescape(cleaned).strip()
    return cleaned[:max_len]


class ExerciseSchema(BaseModel):
    id: Optional[str] = None
    sort_order: int = Field(default=0, ge=0, le=50)
    title: str = Field(min_length=2, max_length=120)
    title_ur: str = Field(min_length=1, max_length=160)
    steps_en: str = Field(min_length=5, max_length=1000)
    steps_ur: str = Field(min_length=2, max_length=1200)
    sets: int = Field(default=3, ge=1, le=20)
    reps: int = Field(default=10, ge=1, le=100)
    hold_seconds: int = Field(default=5, ge=0, le=300)
    time_of_day: str = Field(default="Morning", max_length=60)
    pain_warning_en: str = Field(
        default="Stop immediately if sharp or increasing pain occurs.",
        min_length=5,
        max_length=300,
    )
    pain_warning_ur: str = Field(
        default="اگر تیز یا بڑھتا ہوا درد ہو تو فوراً ورزش روک دیں۔",
        min_length=5,
        max_length=400,
    )
    image_url: str = Field(default="", max_length=500)
    exercise_slug: str = Field(default="", max_length=80)

    @field_validator("title", "title_ur", "steps_en", "steps_ur", "time_of_day", "pain_warning_en", "pain_warning_ur", mode="before")
    @classmethod
    def clean_strings(cls, v):
        return sanitize_text(str(v or ""), 1200)

    @field_validator("image_url", mode="before")
    @classmethod
    def validate_image_url(cls, v):
        s = sanitize_text(str(v or ""), 500)
        if s and not (s.startswith("https://") or s.startswith("http://") or s.startswith("data:image/")):
            return ""
        return s


class ScheduleDaySchema(BaseModel):
    day: str = Field(min_length=2, max_length=20)
    label: str = Field(min_length=2, max_length=20)
    exercises: str = Field(min_length=2, max_length=300)
    duration: str = Field(min_length=1, max_length=30)

    @field_validator("day", "label", "exercises", "duration", mode="before")
    @classmethod
    def clean_sched(cls, v):
        return sanitize_text(str(v or ""), 300)


class AIPlanOutputSchema(BaseModel):
    urdu_simple: str = Field(min_length=10, max_length=6000)
    english_simple: str = Field(min_length=10, max_length=6000)
    precautions_urdu: str = Field(min_length=5, max_length=1500)
    precautions_english: str = Field(min_length=5, max_length=1500)
    exercises: List[ExerciseSchema] = Field(min_length=1, max_length=12)
    schedule: List[ScheduleDaySchema] = Field(min_length=1, max_length=14)

    @field_validator("urdu_simple", "english_simple", "precautions_urdu", "precautions_english", mode="before")
    @classmethod
    def clean_text_fields(cls, v):
        return sanitize_text(str(v or ""), 6000)


class GeneratePlanRequest(BaseModel):
    patient_id: Optional[str] = None
    patient_name: str = Field(min_length=2, max_length=80)
    body_area: str = Field(default="knee")
    instructions: str = Field(min_length=10, max_length=5000)
    language: Literal["en", "ur"] = "ur"

    @field_validator("patient_name", "instructions", mode="before")
    @classmethod
    def clean_req(cls, v):
        return sanitize_text(str(v or ""), 5000)

    @field_validator("body_area", mode="before")
    @classmethod
    def check_area(cls, v):
        val = sanitize_text(str(v or "general"), 30).lower()
        return val if val in ALLOWED_BODY_AREAS else "general"


class UpdatePlanRequest(BaseModel):
    urdu_simple: str = Field(min_length=10, max_length=6000)
    english_simple: str = Field(min_length=10, max_length=6000)
    precautions_urdu: str = Field(min_length=5, max_length=1500)
    precautions_english: str = Field(min_length=5, max_length=1500)
    exercises: List[ExerciseSchema] = Field(min_length=1, max_length=12)
    schedule: List[ScheduleDaySchema] = Field(min_length=1, max_length=14)

    @field_validator("urdu_simple", "english_simple", "precautions_urdu", "precautions_english", mode="before")
    @classmethod
    def clean_upd(cls, v):
        return sanitize_text(str(v or ""), 6000)


class CompletionRequest(BaseModel):
    plan_id: str = Field(min_length=10, max_length=64)
    plan_exercise_id: str = Field(min_length=10, max_length=64)
    pain_level: Literal["none", "mild", "sharp"] = "none"
    share_token: Optional[str] = Field(default=None, max_length=128)
    completed: bool = True


def _clean_body_area_or_condition(v: Any) -> str:
    raw = sanitize_text(str(v or "general"), 60)
    low = raw.lower()
    if low in ALLOWED_BODY_AREAS:
        return low
    return raw or "general"


class PatientCreateRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    age: Optional[int] = Field(default=None, ge=0, le=120)
    phone: str = Field(default="", max_length=32)
    body_area: str = Field(default="knee", max_length=60)
    notes: str = Field(default="", max_length=1000)

    @field_validator("full_name", "phone", "notes", mode="before")
    @classmethod
    def clean_patient_text(cls, v):
        return sanitize_text(str(v or ""), 1000)

    @field_validator("body_area", mode="before")
    @classmethod
    def clean_patient_area(cls, v):
        return _clean_body_area_or_condition(v)


class PatientUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    age: Optional[int] = Field(default=None, ge=0, le=120)
    phone: Optional[str] = Field(default=None, max_length=32)
    body_area: Optional[str] = Field(default=None, max_length=60)
    notes: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("full_name", "phone", "notes", mode="before")
    @classmethod
    def clean_patient_upd(cls, v):
        if v is None:
            return None
        return sanitize_text(str(v), 1000)

    @field_validator("body_area", mode="before")
    @classmethod
    def clean_patient_area_upd(cls, v):
        if v is None:
            return None
        return _clean_body_area_or_condition(v)


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    clinic_name: Optional[str] = Field(default=None, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=32)
    specialization: Optional[str] = Field(default=None, max_length=100)
    registration_number: Optional[str] = Field(default=None, max_length=60)
    default_language: Optional[Literal["en", "ur"]] = None
    whatsapp_template: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("full_name", "clinic_name", "phone", "specialization", "registration_number", "whatsapp_template", mode="before")
    @classmethod
    def clean_prof(cls, v):
        if v is None:
            return None
        return sanitize_text(str(v), 1000)


class DuplicatePlanRequest(BaseModel):
    target_patient_id: str = Field(min_length=10, max_length=64)


class ExtendShareRequest(BaseModel):
    days: int = Field(default=30, ge=1, le=365)


class CallbackRequestCreate(BaseModel):
    plan_id: Optional[str] = Field(default=None, max_length=64)
    pain_level: Literal["none", "mild", "sharp"] = "mild"
    note: str = Field(min_length=3, max_length=600)
    share_token: Optional[str] = Field(default=None, max_length=128)

    @field_validator("note", mode="before")
    @classmethod
    def clean_note(cls, v):
        return sanitize_text(str(v or ""), 600)
