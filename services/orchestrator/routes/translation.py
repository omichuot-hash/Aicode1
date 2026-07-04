from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user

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
        
    # Fetch scripts matching scene coordinates
    scripts_result = await db.execute(
        select(models.Script).where(models.Script.scene_id.in_(scene_ids))
    )
    scripts = scripts_result.scalars().all()
    
    translated_count = 0
    # Simulate translation loops
    for script in scripts:
        raw_lines = script.raw_text.split("\n")
        translated_lines = []
        for line in raw_lines:
            if line.strip() and not line.startswith("INT.") and not line.startswith("EXT."):
                # Obfuscate / simulate translation
                translated_lines.append(f"[{payload.target_language.upper()}] {line}")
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
