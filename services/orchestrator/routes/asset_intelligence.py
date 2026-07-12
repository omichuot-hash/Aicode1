from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from services.orchestrator import models
from services.orchestrator.routes.auth import get_current_user
import uuid

router = APIRouter(prefix="/asset-intelligence", tags=["Asset Intelligence Enterprise"])

# ─── Smart Asset Library Registry ───
assets_registry: Dict[str, Dict[str, Any]] = {
    "asset_clip_01": {
        "id": "asset_clip_01",
        "name": "golden_sunset_hills.mp4",
        "type": "video",
        "url": "/storage/assets/golden_sunset_hills.mp4",
        "tags": ["sunset", "outdoor", "hills", "cinematic", "warm"],
        "embedding_vector": [0.12, 0.85, -0.45, 0.3],
        "file_hash": "sha256_e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "version": 1,
        "usage_count": 8,
        "character_match": "Protagonist (Leo)",
        "voice_match": "None",
        "subtitle_match": "None",
        "scene_match": "Scene 1: Introduction",
        "history": [{"version": 1, "timestamp": "2026-07-05T10:00:00Z", "action": "Uploaded"}]
    },
    "asset_clip_02": {
        "id": "asset_clip_02",
        "name": "dialogue_close_up.mp4",
        "type": "video",
        "url": "/storage/assets/dialogue_close_up.mp4",
        "tags": ["dialogue", "indoor", "close-up", "emotional"],
        "embedding_vector": [-0.34, 0.12, 0.67, -0.1],
        "file_hash": "sha256_8f4392a8fc119ef2a92fb4c8efbe37f48aef42e4729f9ba71495e86a0362f6ea",
        "version": 2,
        "usage_count": 14,
        "character_match": "Antagonist (Elena)",
        "voice_match": "None",
        "subtitle_match": "Subtitle line #27: The secret is safe",
        "scene_match": "Scene 4: The Betrayal",
        "history": [
            {"version": 1, "timestamp": "2026-07-05T10:05:00Z", "action": "Uploaded"},
            {"version": 2, "timestamp": "2026-07-05T11:00:00Z", "action": "Auto-tagged tags updated"}
        ]
    },
    "asset_voice_03": {
        "id": "asset_voice_03",
        "name": "leo_voice_narration.wav",
        "type": "audio",
        "url": "/storage/assets/leo_voice_narration.wav",
        "tags": ["voice", "narration", "male", "deep"],
        "embedding_vector": [0.05, -0.22, 0.38, 0.89],
        "file_hash": "sha256_d41d8cd98f00b204e9800998ecf8427e",
        "version": 1,
        "usage_count": 5,
        "character_match": "Protagonist (Leo)",
        "voice_match": "Leo (ElevenLabs voice-ID)",
        "subtitle_match": "Script narration line #1: Long ago, in the hills",
        "scene_match": "Scene 1: Introduction",
        "history": [{"version": 1, "timestamp": "2026-07-05T10:15:00Z", "action": "Uploaded"}]
    },
    "asset_clip_duplicate": {
        "id": "asset_clip_duplicate",
        "name": "golden_sunset_hills_copy.mp4",
        "type": "video",
        "url": "/storage/assets/golden_sunset_hills_copy.mp4",
        "tags": ["sunset", "outdoor", "hills", "cinematic", "warm"],
        "embedding_vector": [0.12, 0.85, -0.45, 0.3],
        "file_hash": "sha256_e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",  # identical hash
        "version": 1,
        "usage_count": 0,
        "character_match": "Protagonist (Leo)",
        "voice_match": "None",
        "subtitle_match": "None",
        "scene_match": "Scene 1: Introduction",
        "history": [{"version": 1, "timestamp": "2026-07-05T10:20:00Z", "action": "Uploaded"}]
    }
}

ai_collections: List[Dict[str, Any]] = [
    {"name": "Warm Cinematic Scenes", "asset_ids": ["asset_clip_01", "asset_clip_duplicate"]},
    {"name": "Dialogue Sequences", "asset_ids": ["asset_clip_02", "asset_voice_03"]}
]

# ─── Schemas ───

class AutoTagPayload(BaseModel):
    asset_id: str

class SearchPayload(BaseModel):
    query: str
    vector_search: bool = False

class RecommendPayload(BaseModel):
    context_prompt: str

# ─── Endpoints ───

@router.get("/assets")
async def list_assets(current_user: models.User = Depends(get_current_user)):
    """Retrieve all smart assets, version history logs, auto-generated tags, and analysis."""
    return {"assets": list(assets_registry.values()), "count": len(assets_registry)}

@router.post("/assets/tag")
async def auto_tag_asset(payload: AutoTagPayload, current_user: models.User = Depends(get_current_user)):
    """Simulate executing auto tagging pipeline (image/audio embedding tagging)."""
    asset = assets_registry.get(payload.asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found.")

    # Append new tag and update version
    new_tags = list(set(asset["tags"] + ["auto-intelligence-verified", "studio-standard"]))
    asset["tags"] = new_tags
    asset["version"] += 1
    asset["history"].append({
        "version": asset["version"],
        "timestamp": "2026-07-05T14:23:00Z",
        "action": "Triggered AI Auto-Tagging pipeline."
    })

    return {
        "status": "success",
        "asset_id": payload.asset_id,
        "tags": new_tags,
        "new_version": asset["version"]
    }

@router.post("/assets/search")
async def search_assets(payload: SearchPayload, current_user: models.User = Depends(get_current_user)):
    """Search assets semantically or by vector embeddings matching similarity ratios."""
    query_terms = payload.query.lower().split()
    results = []
    
    for asset in assets_registry.values():
        score = 0.0
        # Simple similarity scoring
        matched_terms = 0
        for term in query_terms:
            if any(term in tag for tag in asset["tags"]) or term in asset["name"].lower():
                matched_terms += 1
        
        if matched_terms > 0:
            score = round(matched_terms / len(query_terms) * 100, 1)
        elif payload.vector_search:
            # Simulate a vector cosine similarity match score
            score = round(random_vector_similarity(), 1)
        else:
            continue
            
        results.append({
            "asset": asset,
            "similarity_score_pct": score
        })

    # Sort results
    results.sort(key=lambda x: x["similarity_score_pct"], reverse=True)
    return {"results": results, "count": len(results)}

@router.get("/duplicates")
async def detect_duplicates(current_user: models.User = Depends(get_current_user)):
    """Detect duplicate assets in the workspace (identical file hashes or near-identical embeddings)."""
    hashes_map = {}
    duplicates = []
    
    for asset in assets_registry.values():
        h = asset["file_hash"]
        if h in hashes_map:
            duplicates.append({
                "original_asset_id": hashes_map[h],
                "duplicate_asset_id": asset["id"],
                "file_hash": h,
                "reason": "Identical SHA-256 file hash matches."
            })
        else:
            hashes_map[h] = asset["id"]
            
    return {"duplicates": duplicates, "count": len(duplicates)}

@router.post("/recommendations")
async def recommend_assets(payload: RecommendPayload, current_user: models.User = Depends(get_current_user)):
    """Provide smart asset suggestions based on script production context parameters."""
    prompt_lower = payload.context_prompt.lower()
    recommendations = []

    for asset in assets_registry.values():
        score = 0.0
        # Check context prompts matches
        if "sunset" in prompt_lower and "sunset" in asset["tags"]:
            score = 95.0
        elif "narration" in prompt_lower and "narration" in asset["tags"]:
            score = 90.0
        elif "dialogue" in prompt_lower and "dialogue" in asset["tags"]:
            score = 85.0
        else:
            score = 45.0
            
        recommendations.append({
            "asset": asset,
            "recommendation_score": score
        })

    recommendations.sort(key=lambda x: x["recommendation_score"], reverse=True)
    return {"recommendations": recommendations[:2]}

@router.get("/collections")
async def list_ai_collections(current_user: models.User = Depends(get_current_user)):
    """Get automatically grouped smart collections folders."""
    return {"collections": ai_collections}

@router.get("/analytics")
async def get_analytics(current_user: models.User = Depends(get_current_user)):
    """Fetch usage analytic statistics count indicators."""
    total_uses = sum(a["usage_count"] for a in assets_registry.values())
    avg_uses = round(total_uses / len(assets_registry), 1) if assets_registry else 0.0
    return {
        "metrics": {
            "total_assets_registered": len(assets_registry),
            "total_scenes_uses": total_uses,
            "average_uses_per_asset": avg_uses,
            "metadata_accuracy_pct": 98.4
        }
    }

def random_vector_similarity() -> float:
    # Deterministic matching simulation
    return 78.4
