from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field

# User Schemas
class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    name: str = Field(..., min_length=1)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: EmailStr
    role: str
    created_at: datetime

    class Config:
        from_attributes = True

# Token Schemas
class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"

class TokenData(BaseModel):
    user_id: Optional[str] = None
    email: Optional[str] = None

# Workspace Schemas
class WorkspaceResponse(BaseModel):
    id: str
    name: str
    credits: float
    created_at: datetime

    class Config:
        from_attributes = True

# Project Schemas
class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    aspect_ratio: str = Field("16:9", pattern="^(16:9|9:16|1:1)$")

class ProjectResponse(BaseModel):
    id: str
    workspace_id: str
    name: str
    description: Optional[str] = None
    aspect_ratio: str
    created_at: datetime

    class Config:
        from_attributes = True

# AI Provider Schemas
class AIProviderCreate(BaseModel):
    provider_name: str = Field(..., min_length=1, max_length=100)
    api_key: str = Field(..., min_length=1)
    model_configs: Optional[dict] = None

class AIProviderResponse(BaseModel):
    id: str
    workspace_id: str
    provider_name: str
    model_configs: Optional[dict] = None
    created_at: datetime

    class Config:
        from_attributes = True

# Subtitle Studio Schemas (Sprint 2.5)
class SubtitleCardSchema(BaseModel):
    """A single timed subtitle cue."""
    start_time_ms: int = Field(..., ge=0, description="Cue start time in milliseconds (≥ 0)")
    end_time_ms: int = Field(..., gt=0, description="Cue end time in milliseconds (> 0 and > start)")
    text: str = Field(..., min_length=1, max_length=2000, description="Subtitle cue text (1–2000 chars)")

class SubtitleUpdateRequest(BaseModel):
    """Request body for bulk subtitle track update (PUT /subtitles/{id})."""
    cards: list[SubtitleCardSchema] = Field(..., description="Ordered list of subtitle cues")

class SubtitleShiftRequest(BaseModel):
    """Request body for global timing shift (POST /subtitles/{id}/shift)."""
    shift_ms: int = Field(..., description="Milliseconds to shift (positive = later, negative = earlier)")

class SubtitleTMRequest(BaseModel):
    """Request body for adding translation mappings to Translation Memory."""
    source_text: str = Field(..., min_length=1)
    target_text: str = Field(..., min_length=1)
    source_lang: str = Field(..., min_length=2, max_length=10)
    target_lang: str = Field(..., min_length=2, max_length=10)

class SubtitleGlossaryRequest(BaseModel):
    """Request body for adding glossary term replacements."""
    source_term: str = Field(..., min_length=1)
    target_term: str = Field(..., min_length=1)
    source_lang: str = Field(..., min_length=2, max_length=10)
    target_lang: str = Field(..., min_length=2, max_length=10)

class CueLockRequest(BaseModel):
    """Request body for locking or unlocking a timeline card row."""
    user_id: str = Field(..., min_length=1)

# Translation Schemas
class TranslationRequest(BaseModel):
    target_language: str = Field(..., min_length=1)

# Voice and Character Schemas
class VoiceSettings(BaseModel):
    pitch: float = Field(1.0, ge=0.5, le=2.0)
    speed: float = Field(1.0, ge=0.5, le=2.0)
    stability: float = Field(0.75, ge=0.0, le=1.0)

class CharacterCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    gender: Optional[str] = None
    voice_profile_id: Optional[str] = None
    description: Optional[str] = None
    voice_settings: Optional[VoiceSettings] = None

class CharacterResponse(BaseModel):
    id: str
    project_id: str
    name: str
    gender: Optional[str] = None
    voice_profile_id: Optional[str] = None
    description: Optional[str] = None
    voice_settings: Optional[dict] = None
    created_at: datetime

    class Config:
        from_attributes = True

# TTS Engine Schemas
class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1)
    voice_profile_id: str = Field(..., min_length=1)
    voice_settings: Optional[VoiceSettings] = None

class TTSResponse(BaseModel):
    audio_track_id: str
    file_url: str
    duration_seconds: float

# Render Engine & Video Editor Schemas
class RenderRequest(BaseModel):
    resolution: str = Field("1080p", pattern="^(720p|1080p|4k)$")
    quality: str = Field("high", pattern="^(draft|high|cinema)$")

class RenderJobResponse(BaseModel):
    job_id: str
    status: str
    progress: float
    estimated_time_seconds: float
    output_url: Optional[str] = None

# Lip Sync Schemas
class LipSyncRequest(BaseModel):
    audio_track_id: str
    video_clip_id: str

# Workflow Schemas
class WorkflowCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    dag_steps: dict

# Plugin Schemas
class PluginInstall(BaseModel):
    plugin_id: str = Field(..., min_length=1)
    version: str = Field("1.0.0")

# Billing Schemas
class BillingTransaction(BaseModel):
    amount: float
    transaction_type: str = Field(..., min_length=1)
    reference: Optional[str] = None

# Workspace Invite Schemas
class InviteMember(BaseModel):
    email: EmailStr
    role: str = Field("editor", pattern="^(admin|manager|editor|reviewer)$")

# Diarization Schemas
class DiarizationSegment(BaseModel):
    speaker: str
    start_time_ms: int
    end_time_ms: int
    text: str

class DiarizationJobResponse(BaseModel):
    job_id: str
    status: str
    segments: list[DiarizationSegment]

# Media Asset Schemas
class MediaAssetCreate(BaseModel):
    file_url: str = Field(..., min_length=1, max_length=1024)
    file_type: str = Field(..., pattern="^(video|audio|image)$")
    filename: str = Field(..., min_length=1, max_length=255)
    duration_seconds: float = Field(0.0, ge=0.0)

class MediaAssetResponse(BaseModel):
    id: str
    project_id: str
    file_url: str
    file_type: str
    filename: str
    duration_seconds: float
    created_at: datetime

    class Config:
        from_attributes = True




