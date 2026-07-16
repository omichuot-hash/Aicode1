from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List
import uuid

from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user

router = APIRouter(prefix="/projects/{project_id}/scenes", tags=["Scenes"])


async def _require_project_access(
    project_id: str,
    current_user: models.User,
    db: AsyncSession
) -> models.Project:
    """Verify the current user has access to the given project via workspace membership."""
    proj_uuid = uuid.UUID(project_id)
    res = await db.execute(
        select(models.Project).where(models.Project.id == proj_uuid)
    )
    project = res.scalars().first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

    member_res = await db.execute(
        select(models.WorkspaceMember).where(
            models.WorkspaceMember.workspace_id == project.workspace_id,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    if not member_res.scalars().first():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    return project


@router.get("", response_model=List[schemas.SceneResponse])
async def list_scenes(
    project_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """List all scenes for a project, ordered by scene_number."""
    proj_uuid = uuid.UUID(project_id)
    await _require_project_access(project_id, current_user, db)

    res = await db.execute(
        select(models.Scene)
        .where(models.Scene.project_id == proj_uuid)
        .order_by(models.Scene.scene_number)
    )
    return res.scalars().all()


@router.post("", response_model=schemas.SceneResponse, status_code=status.HTTP_201_CREATED)
async def create_scene(
    project_id: str,
    payload: schemas.SceneCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Create a new scene within a project."""
    from datetime import datetime, timezone
    project = await _require_project_access(project_id, current_user, db)

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    new_scene = models.Scene(
        id=uuid.uuid4(),
        project_id=project.id,
        scene_number=payload.scene_number,
        title=payload.title,
        setting=payload.setting,
        location=payload.location,
        time_of_day=payload.time_of_day,
        created_at=now,
        updated_at=now
    )
    db.add(new_scene)
    await db.commit()
    await db.refresh(new_scene)
    return new_scene


@router.get("/{scene_id}", response_model=schemas.SceneResponse)
async def get_scene(
    project_id: str,
    scene_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieve a single scene by ID."""
    await _require_project_access(project_id, current_user, db)
    scene_uuid = uuid.UUID(scene_id)

    res = await db.execute(
        select(models.Scene).where(models.Scene.id == scene_uuid)
    )
    scene = res.scalars().first()
    if not scene:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scene not found.")
    return scene


@router.patch("/{scene_id}", response_model=schemas.SceneResponse)
async def update_scene(
    project_id: str,
    scene_id: str,
    payload: schemas.SceneUpdate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Update scene metadata fields."""
    from datetime import datetime, timezone
    await _require_project_access(project_id, current_user, db)
    scene_uuid = uuid.UUID(scene_id)

    res = await db.execute(
        select(models.Scene).where(models.Scene.id == scene_uuid)
    )
    scene = res.scalars().first()
    if not scene:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scene not found.")

    if payload.scene_number is not None:
        scene.scene_number = payload.scene_number
    if payload.title is not None:
        scene.title = payload.title
    if payload.setting is not None:
        scene.setting = payload.setting
    if payload.location is not None:
        scene.location = payload.location
    if payload.time_of_day is not None:
        scene.time_of_day = payload.time_of_day

    scene.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    await db.commit()
    await db.refresh(scene)
    return scene


@router.delete("/{scene_id}", status_code=status.HTTP_200_OK)
async def delete_scene(
    project_id: str,
    scene_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Delete a scene. All dependent scripts, clips, and audio are CASCADE deleted."""
    await _require_project_access(project_id, current_user, db)
    scene_uuid = uuid.UUID(scene_id)

    res = await db.execute(
        select(models.Scene).where(models.Scene.id == scene_uuid)
    )
    scene = res.scalars().first()
    if not scene:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scene not found.")

    await db.delete(scene)
    await db.commit()
    return {"status": "success", "message": "Scene deleted successfully."}
