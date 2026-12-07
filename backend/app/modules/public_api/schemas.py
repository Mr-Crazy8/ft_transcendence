from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, field_validator


def _strip_non_empty(value: str, field_name: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_name} cannot be blank")
    return cleaned


# --- API Key Schemas ---


class ApiKeyCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, examples=["My CLI Script"])
    expires_in_days: int | None = Field(
        default=None, ge=1, le=365, description="Optional expiration in days"
    )

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _strip_non_empty(value, "API key name")


class ApiKeyCreatedResponse(BaseModel):
    id: int
    name: str
    key_prefix: str
    api_key: str = Field(..., description="Shown only once. Store it securely.")
    expires_at: datetime | None
    created_at: datetime


class ApiKeyInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    key_prefix: str
    is_active: bool
    created_at: datetime
    last_used_at: datetime | None
    expires_at: datetime | None


# --- Public Post Schemas ---


class PublicPostCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=5000, examples=["Hello via Public API!"])

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        return _strip_non_empty(value, "Post content")


class PublicPostUpdate(BaseModel):
    content: str = Field(..., min_length=1, max_length=5000, examples=["Updated post content"])

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        return _strip_non_empty(value, "Post content")


class PublicPostResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    content: str
    author_id: int
    created_at: datetime
    edited_at: datetime | None


class PublicPostListResponse(BaseModel):
    items: list[PublicPostResponse]
    limit: int
    offset: int
