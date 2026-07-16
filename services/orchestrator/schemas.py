from datetime import datetime
import uuid
from typing import Optional, List, Dict, Any, Union
from pydantic import BaseModel, Field, BeforeValidator, ConfigDict
from typing import Annotated
import re

# Custom EmailStr that allows reserved/special-use TLDs like .local
email_regex = re.compile(r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$")

def validate_email(v: str) -> str:
    if not isinstance(v, str):
        raise ValueError("email must be a string")
    v = v.strip().lower()
    if not email_regex.match(v):
        raise ValueError("invalid email format")
    return v

EmailStr = Annotated[str, BeforeValidator(validate_email)]

# User Schemas
class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    name: str = Field(..., min_length=1)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    email: EmailStr
    role: str
    created_at: datetime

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
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    name: str
    credits: float
    created_at: datetime

# Project Schemas
class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    aspect_ratio: str = Field("16:9", pattern="^(16:9|9:16|1:1)$")

class ProjectResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    workspace_id: Union[uuid.UUID, str]
    name: str
    description: Optional[str] = None
    aspect_ratio: str
    created_at: datetime

# AI Provider Schemas
class AIProviderCreate(BaseModel):
    provider_name: str = Field(..., min_length=1, max_length=100)
    api_key: str = Field(..., min_length=1)
    model_configs: Optional[dict] = None

class AIProviderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    workspace_id: Union[uuid.UUID, str]
    provider_name: str
    model_configs: Optional[dict] = None
    created_at: datetime

# Subtitle Studio Schemas (Sprint 2.5)
class SubtitleCardSchema(BaseModel):
    """A single timed subtitle cue."""
    start_time_ms: int = Field(..., ge=0, description="Cue start time in milliseconds (≥ 0)")
    end_time_ms: int = Field(..., gt=0, description="Cue end time in milliseconds (> 0 and > start)")
    text: str = Field(..., min_length=1, max_length=2000, description="Subtitle cue text (1–2000 chars)")

class SubtitleUpdateRequest(BaseModel):
    """Request body for bulk subtitle track update (PUT /subtitles/{id})."""
    cards: list[SubtitleCardSchema] = Field(..., description="Ordered list of subtitle cues")

class SubtitleCuePatch(BaseModel):
    translated_text: Optional[str] = None
    start_time_ms: Optional[int] = None
    end_time_ms: Optional[int] = None
    text: Optional[str] = None
    status: Optional[str] = None
    speaker: Optional[str] = None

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
    emotion: Optional[str] = "neutral"
    pause_ms: Optional[int] = 0
    provider: Optional[str] = "elevenlabs"

class CharacterCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    gender: Optional[str] = None
    voice_profile_id: Optional[str] = None
    description: Optional[str] = None
    voice_settings: Optional[VoiceSettings] = None

class CharacterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    project_id: Union[uuid.UUID, str]
    name: str
    gender: Optional[str] = None
    voice_profile_id: Optional[str] = None
    description: Optional[str] = None
    voice_settings: Optional[dict] = None
    character_metadata: Optional[dict] = None
    created_at: datetime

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
    format: Optional[str] = "mp4"
    profile: Optional[str] = "youtube"
    use_gpu: Optional[bool] = False
    parallel_threads: Optional[int] = 1
    burn_subtitles: Optional[bool] = False
    enable_cache: Optional[bool] = True
    hardware_encoding: Optional[str] = "nvenc"

class RenderJobResponse(BaseModel):
    job_id: str
    status: str
    progress: float
    estimated_time_seconds: float
    output_url: Optional[str] = None
    render_logs: Optional[List[str]] = None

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
    seed: Optional[int] = None

class MediaAssetResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    project_id: Union[uuid.UUID, str]
    file_url: str
    file_type: str
    filename: str
    duration_seconds: float
    seed: Optional[int] = None
    metadata_json: Optional[dict] = None
    created_at: datetime

# QC Schemas
class QCWarnItem(BaseModel):
    cue_index: int
    rule_type: str
    message: str
    severity: str # 'error' | 'warning'
    suggestions: list[str] = []

class QCReportResponse(BaseModel):
    subtitle_id: str
    warning_count: int
    warnings_list: list[QCWarnItem]
    translation_quality_score: float = 100.0

class AutoSplitSuggestion(BaseModel):
    cue_index: int
    original_text: str
    suggested_text: str

class AutoSplitResponse(BaseModel):
    subtitle_id: str
    suggestions: list[AutoSplitSuggestion]

class StoryboardGeneratePayload(BaseModel):
    prompt: str = Field(..., min_length=1)
    negative_prompt: Optional[str] = None
    seed: Optional[int] = None
    aspect_ratio: Optional[str] = "16:9"

# Screenplay schemas
class ScreenplaySavePayload(BaseModel):
    fountain_content: str
    version_description: Optional[str] = None

class ScreenplayResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    project_id: Union[uuid.UUID, str]
    fountain_content: str
    version: int
    created_at: datetime
    updated_at: datetime

class ScreenplayVersionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    version: int
    description: Optional[str] = None
    created_at: datetime

class ScreenplayCommentCreate(BaseModel):
    line_number: int
    comment_text: str

class ScreenplayCommentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    screenplay_id: Union[uuid.UUID, str]
    user_id: Union[uuid.UUID, str]
    line_number: int
    comment_text: str
    created_at: datetime

class AIActionPayload(BaseModel):
    action: str
    target_text: str
    tone_profile: Optional[str] = "dramatic"

class StoryboardFrameResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    project_id: Union[uuid.UUID, str]
    scene_id: Optional[Union[uuid.UUID, str]] = None
    shot_number: int
    prompt: str
    camera_angle: Optional[str] = None
    lens: Optional[str] = None
    movement: Optional[str] = None
    lighting: Optional[str] = None
    mood: Optional[str] = None
    file_url: Optional[str] = None
    seed: Optional[int] = None
    status: str
    version: int
    created_at: datetime

class SceneCompositionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    scene_id: Union[uuid.UUID, str]
    camera_preset: Optional[str] = None
    lighting_preset: Optional[str] = None
    mood_preset: Optional[str] = None
    environment_preset: Optional[str] = None
    music_url: Optional[str] = None
    effects_url: Optional[str] = None
    validation_rules: Optional[Dict[str, Any]] = None
    timeline_items: Optional[List[Dict[str, Any]]] = None
    version: int
    created_at: datetime


# Scene Schemas
class SceneCreate(BaseModel):
    scene_number: int = Field(..., ge=1)
    title: str = Field(..., min_length=1, max_length=255)
    setting: Optional[str] = None
    location: Optional[str] = None
    time_of_day: Optional[str] = None

class SceneUpdate(BaseModel):
    scene_number: Optional[int] = Field(None, ge=1)
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    setting: Optional[str] = None
    location: Optional[str] = None
    time_of_day: Optional[str] = None

class SceneResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    project_id: Union[uuid.UUID, str]
    scene_number: int
    title: str
    setting: Optional[str] = None
    location: Optional[str] = None
    time_of_day: Optional[str] = None
    created_at: datetime
    updated_at: datetime


# Glossary & Dictionary Schemas
class GlossaryCreate(BaseModel):
    name: str
    source_lang: Optional[str] = "zh-CN"
    target_lang: Optional[str] = "vi-VN"

class GlossaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    workspace_id: Union[uuid.UUID, str]
    name: str
    source_lang: str
    target_lang: str
    created_at: datetime

class GlossaryEntryCreate(BaseModel):
    source_text: str
    target_text: str
    category: Optional[str] = "general"
    priority: Optional[int] = 0

class GlossaryEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    glossary_id: Union[uuid.UUID, str]
    source_text: str
    target_text: str
    category: Optional[str]
    priority: int
    created_at: datetime

class NameDictionaryEntryCreate(BaseModel):
    source_name: str
    target_name: str
    description: Optional[str] = None

class NameDictionaryEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    workspace_id: Union[uuid.UUID, str]
    source_name: str
    target_name: str
    description: Optional[str]
    created_at: datetime

# Translation Pipeline Schemas
class PipelineProtectRequest(BaseModel):
    text: str
    workspace_id: Optional[str] = None
    use_name: Optional[bool] = True
    use_cultivation: Optional[bool] = True
    use_relationship: Optional[bool] = True
    use_place: Optional[bool] = True

class PipelineProtectResponse(BaseModel):
    original_text: str
    protected_text: str
    protection_map: Dict[str, str]  # placeholder -> target_vietnamese
    entity_types: Dict[str, str]     # placeholder -> entity_type (name, place etc)

class PipelineRestoreRequest(BaseModel):
    translated_text: str
    protection_map: Dict[str, str]
    original_text: str

class PipelineRestoreResponse(BaseModel):
    final_text: str
    warnings: List[str]

class PipelineTranslateRequest(BaseModel):
    text: str
    workspace_id: Optional[str] = None
    provider: Optional[str] = "gemini"  # gemini, openai, claude, deepseek
    model: Optional[str] = None
    prompt_template_id: Optional[str] = None

class PipelineTranslateResponse(BaseModel):
    original_text: str
    translated_text: str
    final_text: str
    warnings: List[str]
    processing_time_ms: float


# Translation Job Schemas
class TranslationJobCreate(BaseModel):
    subtitle_id: Union[uuid.UUID, str]
    workspace_id: Union[uuid.UUID, str]
    provider: Optional[str] = "gemini"
    model: Optional[str] = None
    prompt_profile: Optional[str] = "donghua"  # donghua, novel, movie, cultivation, historical

class TranslationJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    track_id: Union[uuid.UUID, str]  # points to subtitles.id
    provider_id: Optional[Union[uuid.UUID, str]]
    status: str
    progress: float
    created_at: datetime
    updated_at: datetime

class ProviderHealthResponse(BaseModel):
    provider: str
    is_active: bool
    status: str


# Storage Schemas
class StorageNodeCreate(BaseModel):
    workspace_id: Union[uuid.UUID, str]
    parent_id: Optional[Union[uuid.UUID, str]] = None
    name: str
    type: str  # 'folder' or 'file'
    file_size_bytes: Optional[int] = 0
    mime_type: Optional[str] = None

class StorageNodeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    workspace_id: Union[uuid.UUID, str]
    parent_id: Optional[Union[uuid.UUID, str]]
    name: str
    type: str
    file_path: Optional[str]
    file_size_bytes: int
    mime_type: Optional[str]
    created_at: datetime

class WorkspaceQuotaResponse(BaseModel):
    workspace_id: Union[uuid.UUID, str]
    storage_limit_bytes: int
    storage_used_bytes: int
    percentage_used: float

# Asset Metadata Schemas
class AssetMetadataCreate(BaseModel):
    storage_node_id: Union[uuid.UUID, str]
    tags: Optional[str] = None
    duration_seconds: Optional[float] = None
    resolution: Optional[str] = None

class AssetMetadataResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    storage_node_id: Union[uuid.UUID, str]
    tags: Optional[str]
    duration_seconds: Optional[float]
    resolution: Optional[str]
    updated_at: datetime

# Global Search Schemas
class SearchResultItem(BaseModel):
    type: str  # 'project', 'screenplay', 'subtitle', 'glossary'
    id: Union[uuid.UUID, str]
    title: str
    context: Optional[str] = None

class GlobalSearchResponse(BaseModel):
    query: str
    results: List[SearchResultItem]

# Version Snapshot Schemas
class VersionSnapshotCreate(BaseModel):
    entity_type: str  # 'screenplay' or 'subtitle'
    entity_id: Union[uuid.UUID, str]
    content_snapshot: str

class VersionSnapshotResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    entity_type: str
    entity_id: Union[uuid.UUID, str]
    version_number: int
    content_snapshot: str
    created_by: Optional[Union[uuid.UUID, str]]
    created_at: datetime


# Prompt Template Schemas
class PromptTemplateCreate(BaseModel):
    workspace_id: Union[uuid.UUID, str]
    name: str
    category: str  # e.g. 'donghua', 'historical'
    prompt_text: str
    variables: Optional[List[str]] = []

class PromptTemplateUpdate(BaseModel):
    name: Optional[str] = None
    prompt_text: Optional[str] = None
    is_default: Optional[bool] = None
    is_active: Optional[bool] = None

class PromptTemplateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    workspace_id: Union[uuid.UUID, str]
    name: str
    category: str
    prompt_text: str
    version: int
    variables: Optional[List[str]]
    is_default: bool
    is_active: bool
    created_at: datetime
    updated_at: datetime

# Translation Batch Schemas
class TranslationBatchResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    job_id: Union[uuid.UUID, str]
    status: str
    priority: int
    total_segments: int
    processed_segments: int
    failed_segments: int
    created_at: datetime


# Workspace Audit Log Schemas
class WorkspaceAuditLogCreate(BaseModel):
    action: str = Field(..., min_length=1, max_length=255)
    details: Optional[str] = None

class WorkspaceAuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    workspace_id: Union[uuid.UUID, str]
    user_id: Union[uuid.UUID, str]
    action: str
    details: Optional[str] = None
    created_at: datetime







