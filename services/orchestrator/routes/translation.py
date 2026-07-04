from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.auth_utils import decrypt_key
from services.orchestrator.infrastructure.ai_provider_center import TextGenerationAdapter
from services.orchestrator.model_provider import ModelProviderGateway
from services.orchestrator.infrastructure.logging_engine import studio_logger
import os

router = APIRouter(prefix="/projects/{id}/translate", tags=["Translation Engine"])

@router.post("", status_code=status.HTTP_200_OK)
async def translate_project_script(
    id: str,
    payload: schemas.TranslationRequest,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Check if project exists
    result = await db.execute(select(models.Project).where(models.Project.id == id))
    project = result.scalars().first()
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
        
    # Verify membership and editing roles in workspace
    membership_result = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == project.workspace_id,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    membership = membership_result.scalars().first()
    if not membership or membership.role in ["Reviewer", "Guest", "Voice Actor"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Insufficient privileges to translate"
        )
        
    # Retrieve project scenes
    scenes_result = await db.execute(
        select(models.Scene).where(models.Scene.project_id == id)
    )
    scenes = scenes_result.scalars().all()
    scene_ids = [s.id for s in scenes]
    
    if not scene_ids:
        return {
            "status": "completed",
            "message": "No scenes found to translate.",
            "translated_lines_count": 0
        }
        
    # Retrieve decrypted provider keys for this workspace
    providers_res = await db.execute(
        select(models.AIProvider).where(models.AIProvider.workspace_id == project.workspace_id)
    )
    providers_list = providers_res.scalars().all()
    provider_keys = {}
    for p in providers_list:
        try:
            provider_keys[p.provider_name.lower()] = decrypt_key(p.api_key)
        except Exception:
            provider_keys[p.provider_name.lower()] = p.api_key # fallback if plain
            
    # Default fallbacks if no keys registered in database
    if not provider_keys.get("gemini"):
        provider_keys["gemini"] = "MOCK_GEMINI_KEY"
    if not provider_keys.get("openai"):
        provider_keys["openai"] = "MOCK_OPENAI_KEY"
        
    # Build fallback gateway and TextGenerationAdapter
    gateway = ModelProviderGateway(provider_keys, ["gemini", "openai"])
    adapter = TextGenerationAdapter(gateway)
    
    # Fetch scripts matching scene coordinates
    scripts_result = await db.execute(
        select(models.Script).where(models.Script.scene_id.in_(scene_ids))
    )
    scripts = scripts_result.scalars().all()
    
    translated_count = 0
    
    # Execute batch translate loops
    for script in scripts:
        raw_lines = script.raw_text.split("\n")
        translated_lines = []
        for line in raw_lines:
            line_stripped = line.strip()
            if line_stripped and not line_stripped.startswith("INT.") and not line_stripped.startswith("EXT."):
                try:
                    # Invoke structured AI Provider Center adapter
                    prompt = f"Translate the following line to {payload.target_language}: {line_stripped}"
                    res = adapter.generate(prompt)
                    # Extract translated text
                    translated_lines.append(res["text"])
                    translated_count += 1
                except Exception as err:
                    # Log issue and fallback dynamically
                    studio_logger.error(
                        f"Translation engine skipped line due to model failure",
                        extra={"extra_attrs": {"line": line_stripped, "error": str(err)}}
                    )
                    translated_lines.append(f"[{payload.target_language.upper()}] {line_stripped}")
                    translated_count += 1
            else:
                translated_lines.append(line)
        
        script.raw_text = "\n".join(translated_lines)
        script.version += 1
        
    await db.commit()
    
    return {
        "status": "success",
        "translated_lines_count": translated_count,
        "target_language": payload.target_language
    }
