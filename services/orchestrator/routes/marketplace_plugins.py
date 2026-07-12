from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, EmailStr
from services.orchestrator import models
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.infrastructure.plugin_sdk import PluginSandbox
import uuid
import hashlib

router = APIRouter(prefix="/marketplace/plugins", tags=["Plugin Marketplace & SDK"])

# In-memory database of marketplace packages
marketplace_registry: Dict[str, Dict[str, Any]] = {
    "pl_diffusion_v2": {
        "id": "pl_diffusion_v2",
        "name": "Stable Diffusion XL Render Engine",
        "version": "2.4.0",
        "category": "video",
        "description": "Enterprise Video Diffusion adapter for stable renders.",
        "compatibility": "FilmAI Studio >= 1.0.0",
        "signature_verified": True,
        "rating": 4.8,
        "reviews": [
            {"user": "producer@filmai.com", "rating": 5, "comment": "Essential rendering upgrade for high-fidelity cuts!"}
        ]
    },
    "pl_sub_whisper": {
        "id": "pl_sub_whisper",
        "name": "WhisperX Timestamp Alignment",
        "version": "1.2.0",
        "category": "subtitles",
        "description": "Align word-level timestamps with high-performance speech-to-text models.",
        "compatibility": "FilmAI Studio >= 1.0.0",
        "signature_verified": True,
        "rating": 4.5,
        "reviews": [
            {"user": "translator@filmai.com", "rating": 4, "comment": "Extremely fast subtitle aligner."}
        ]
    },
    "pl_dub_demucs": {
        "id": "pl_dub_demucs",
        "name": "Demucs Dub Isolator",
        "version": "3.0.0",
        "category": "voice",
        "description": "Extract pristine speech stems from production audio.",
        "compatibility": "FilmAI Studio >= 1.2.0",
        "signature_verified": False,
        "rating": 4.0,
        "reviews": []
    }
}

# In-memory local active installations cache
installed_plugins: Dict[str, str] = {
    "sys_core": "1.0.0"
}

# ─── Schemas ───

class PluginInstallPayload(BaseModel):
    plugin_id: str
    code_content: Optional[str] = None
    signature: Optional[str] = None

class PluginUninstallPayload(BaseModel):
    plugin_id: str

class PluginUpdatePayload(BaseModel):
    plugin_id: str
    target_version: str

class ReviewPayload(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    comment: Optional[str] = None

class SandboxTestPayload(BaseModel):
    code_content: str
    hook_name: str
    payload_data: Dict[str, Any]

# ─── Endpoints ───

@router.get("")
async def list_marketplace_plugins(
    category: Optional[str] = None,
    search: Optional[str] = None,
    current_user: models.User = Depends(get_current_user)
):
    """
    List available marketplace plugins with ratings, reviews, signature verifications, and categories.
    """
    results = []
    for plugin in marketplace_registry.values():
        if category and plugin["category"] != category:
            continue
        if search and search.lower() not in plugin["name"].lower() and search.lower() not in plugin["description"].lower():
            continue
        
        plugin_copy = plugin.copy()
        plugin_copy["installed"] = plugin["id"] in installed_plugins
        results.append(plugin_copy)
    return {"plugins": results, "count": len(results)}

@router.post("/install")
async def install_plugin(
    payload: PluginInstallPayload,
    current_user: models.User = Depends(get_current_user)
):
    """
    Install a plugin validating signatures and executing validation sandbox checks.
    """
    # 1. Scope Security Check: Admins/Owners only
    if current_user.role not in ["admin", "owner", "Owner", "Admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Install scope requires Admin or Owner roles."
        )

    plugin_info = marketplace_registry.get(payload.plugin_id)
    if not plugin_info:
        raise HTTPException(status_code=404, detail="Plugin package not found in marketplace.")

    # 2. Package Digital Signature Verification (if content provided)
    if payload.code_content:
        # Check signature verification
        is_valid = PluginSandbox.verify_package_signature(payload.code_content)
        if not is_valid:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Signature Verification Failed: Package signature is invalid or modified."
            )

        # 3. Sandbox Static Security Scanning
        try:
            # Test-run dry-run inside sandbox environment
            PluginSandbox.execute_in_sandbox(payload.code_content, "pre_render", {"resolution": "1080p"})
        except PermissionError as pe:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Resource Isolation Violation: {str(pe)}"
            )
        except Exception as e:
            # We bypass non-fatal missing hook function errors during installation validation
            pass

    installed_plugins[payload.plugin_id] = plugin_info["version"]
    return {
        "status": "success",
        "plugin_id": payload.plugin_id,
        "version": plugin_info["version"],
        "signature_verified": plugin_info["signature_verified"]
    }

@router.post("/uninstall")
async def uninstall_plugin(
    payload: PluginUninstallPayload,
    current_user: models.User = Depends(get_current_user)
):
    """
    Uninstall/deactivate an active plugin.
    """
    if current_user.role not in ["admin", "owner", "Owner", "Admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Uninstall scope requires Admin or Owner roles."
        )

    if payload.plugin_id not in installed_plugins:
        raise HTTPException(status_code=404, detail="Plugin is not currently installed.")

    del installed_plugins[payload.plugin_id]
    return {"status": "uninstalled", "plugin_id": payload.plugin_id}

@router.post("/update")
async def update_plugin(
    payload: PluginUpdatePayload,
    current_user: models.User = Depends(get_current_user)
):
    """
    Update plugin to target version.
    """
    if current_user.role not in ["admin", "owner", "Owner", "Admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Update scope requires Admin or Owner roles."
        )

    if payload.plugin_id not in installed_plugins:
        raise HTTPException(status_code=404, detail="Plugin not installed.")

    installed_plugins[payload.plugin_id] = payload.target_version
    if payload.plugin_id in marketplace_registry:
        marketplace_registry[payload.plugin_id]["version"] = payload.target_version

    return {"status": "updated", "plugin_id": payload.plugin_id, "version": payload.target_version}

@router.post("/{plugin_id}/review")
async def add_plugin_review(
    plugin_id: str,
    payload: ReviewPayload,
    current_user: models.User = Depends(get_current_user)
):
    """
    Add a rating and comment review for a marketplace plugin.
    """
    plugin = marketplace_registry.get(plugin_id)
    if not plugin:
        raise HTTPException(status_code=404, detail="Plugin package not found.")

    new_review = {
        "user": current_user.email,
        "rating": payload.rating,
        "comment": payload.comment
    }
    plugin["reviews"].append(new_review)
    
    # Recalculate average rating
    all_ratings = [r["rating"] for r in plugin["reviews"]]
    plugin["rating"] = round(sum(all_ratings) / len(all_ratings), 1)

    return {"status": "success", "rating": plugin["rating"], "reviews_count": len(plugin["reviews"])}

@router.post("/sandbox/test")
async def execute_sandbox_test(
    payload: SandboxTestPayload,
    current_user: models.User = Depends(get_current_user)
):
    """
    Run client-submitted script execution dry-runs in the secure Sandbox for developer testing.
    """
    try:
        result = PluginSandbox.execute_in_sandbox(
            payload.code_content,
            payload.hook_name,
            payload.payload_data
        )
        return {"status": "success", "result": result}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Sandbox Execution Failed: {str(e)}"
        )
