from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from services.orchestrator import models
from services.orchestrator.routes.auth import get_current_user
import uuid

router = APIRouter(prefix="/training-center", tags=["AI Training Center"])

# ─── Mock Training Data stores ───

datasets_registry: Dict[str, Dict[str, Any]] = {
    "dataset_images_leo": {
        "id": "dataset_images_leo",
        "name": "Leo Character Close-ups",
        "type": "images",
        "samples_count": 25,
        "size_bytes": 48200000,
        "status": "ready"
    },
    "dataset_style_noir": {
        "id": "dataset_style_noir",
        "name": "Film Noir Cinematic Frames",
        "type": "images",
        "samples_count": 50,
        "size_bytes": 102400000,
        "status": "ready"
    },
    "dataset_voice_narrator": {
        "id": "dataset_voice_narrator",
        "name": "Deep voice Narration Audio Samples",
        "type": "audio",
        "samples_count": 12,
        "size_bytes": 15000000,
        "status": "ready"
    }
}

training_jobs: Dict[str, Dict[str, Any]] = {
    "job_lora_leo": {
        "id": "job_lora_leo",
        "name": "Leo LoRA Model (v1)",
        "type": "lora_character",
        "dataset_id": "dataset_images_leo",
        "status": "completed",
        "progress": 100.0,
        "epochs": 10,
        "learning_rate": 0.0001,
        "checkpoints": ["epoch_5.safetensors", "epoch_10.safetensors"],
        "metrics": {"loss": 0.045, "accuracy": 98.2},
        "history": [
            {"version": 1, "timestamp": "2026-07-05T12:00:00Z", "changed_by": "director@filmai.com"}
        ]
    },
    "job_tuning_voice": {
        "id": "job_tuning_voice",
        "name": "Narrator voice fine-tune",
        "type": "voice_finetuning",
        "dataset_id": "dataset_voice_narrator",
        "status": "training",
        "progress": 45.0,
        "epochs": 5,
        "learning_rate": 0.00005,
        "checkpoints": ["checkpoint_step_1000.pt"],
        "metrics": {"loss": 0.185, "accuracy": 89.4},
        "history": [
            {"version": 1, "timestamp": "2026-07-05T13:30:00Z", "changed_by": "director@filmai.com"}
        ]
    }
}

prompt_templates: List[Dict[str, Any]] = [
    {"name": "Cinematic Film Noir Close-Up", "template": "Close-up cinematic shot of {character}, high contrast shadow play, film noir aesthetic, 35mm photography, volumetric smoke, dramatic mood."},
    {"name": "Ethereal Sunset Landscape", "template": "Wide angle landscape shot of {environment}, golden hour light rays, warm color palette, Unreal Engine 5 render, highly detailed, photorealistic."}
]

evaluations_comparison: List[Dict[str, Any]] = [
    {
        "lora_id": "job_lora_leo",
        "base_model": "stable-diffusion-xl",
        "fid_score": 14.8,
        "user_rating": 4.8,
        "status": "Production Ready"
    },
    {
        "lora_id": "job_tuning_voice",
        "base_model": "elevenlabs-v2",
        "fid_score": 0.0,  # N/A for voice
        "user_rating": 4.2,
        "status": "Evaluating"
    }
]

# ─── Schemas ───

class DatasetRegisterPayload(BaseModel):
    name: str = Field(..., min_length=1)
    type: str = Field("images")
    samples_count: int = Field(10, ge=1)
    size_bytes: int = Field(1000000, ge=1)

class JobLaunchPayload(BaseModel):
    name: str = Field(..., min_length=1)
    type: str = Field("lora_character")  # lora_character, lora_style, voice_finetuning
    dataset_id: str
    epochs: int = Field(10, ge=1, le=100)
    learning_rate: float = Field(0.0001, ge=0.000001, le=0.01)

class PromptOptimizePayload(BaseModel):
    raw_prompt: str
    target_style: str

# ─── Endpoints ───

@router.get("/datasets")
async def list_datasets(current_user: models.User = Depends(get_current_user)):
    """Retrieve all uploaded training dataset references."""
    return {"datasets": list(datasets_registry.values()), "count": len(datasets_registry)}

@router.post("/datasets")
async def register_dataset(payload: DatasetRegisterPayload, current_user: models.User = Depends(get_current_user)):
    """Register a new training dataset catalog reference."""
    d_id = f"dataset_{payload.type}_{uuid.uuid4().hex[:6]}"
    new_dataset = {
        "id": d_id,
        "name": payload.name,
        "type": payload.type,
        "samples_count": payload.samples_count,
        "size_bytes": payload.size_bytes,
        "status": "ready"
    }
    datasets_registry[d_id] = new_dataset
    return {"status": "success", "dataset_id": d_id}

@router.get("/jobs")
async def list_jobs(current_user: models.User = Depends(get_current_user)):
    """List all custom training runs, current progress epochs, and loss metrics."""
    return {"jobs": list(training_jobs.values()), "count": len(training_jobs)}

@router.post("/jobs")
async def launch_job(payload: JobLaunchPayload, current_user: models.User = Depends(get_current_user)):
    """Spawn a background AI LoRA/Fine-Tuning task enqueued in GPU nodes."""
    if payload.dataset_id not in datasets_registry:
        raise HTTPException(status_code=400, detail="Target dataset not registered.")

    job_id = f"job_{uuid.uuid4().hex[:12]}"
    new_job = {
        "id": job_id,
        "name": payload.name,
        "type": payload.type,
        "dataset_id": payload.dataset_id,
        "status": "queued",
        "progress": 0.0,
        "epochs": payload.epochs,
        "learning_rate": payload.learning_rate,
        "checkpoints": [],
        "metrics": {"loss": 1.2, "accuracy": 10.0},
        "history": [
            {"version": 1, "timestamp": "2026-07-05T14:30:00Z", "changed_by": current_user.email}
        ]
    }
    training_jobs[job_id] = new_job
    return {"status": "launched", "job_id": job_id}

@router.get("/prompts/templates")
async def list_prompt_templates(current_user: models.User = Depends(get_current_user)):
    """List optimized prompt templates."""
    return {"templates": prompt_templates}

@router.post("/prompts/optimize")
async def optimize_prompt(payload: PromptOptimizePayload, current_user: models.User = Depends(get_current_user)):
    """Optimize prompt inputs to build high-quality diffusion or LLM screenplay scripts."""
    raw = payload.raw_prompt
    style = payload.target_style
    
    # Simple prompt optimizer rule expansions
    optimized = f"Super-resolved {style} frame: {raw}, volumetric cinematic lighting, photorealistic 8k, raytraced shadows, detailed textures."
    return {
        "raw_prompt": raw,
        "optimized_prompt": optimized,
        "tokens_saved_estimate": 15
    }

@router.get("/evaluations")
async def get_evaluations(current_user: models.User = Depends(get_current_user)):
    """Retrieve comparisons and assessments ratings of trained models side-by-side."""
    return {"evaluations": evaluations_comparison}
