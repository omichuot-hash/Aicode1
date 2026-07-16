from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func, or_
import uuid

from services.orchestrator.database import get_db
from services.orchestrator import models
from services.orchestrator.routes.auth import get_current_user

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/summary")
async def get_dashboard_summary(
    workspace_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify membership
    ws_uuid = uuid.UUID(workspace_id)
    membership_result = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == ws_uuid,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    membership = membership_result.scalars().first()
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: You are not a member of this workspace"
        )
        
    # Get workspace details (credits)
    workspace_result = await db.execute(
        select(models.Workspace).where(models.Workspace.id == ws_uuid)
    )
    workspace = workspace_result.scalars().first()
    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace not found"
        )
        
    # Get total projects count
    projects_count_result = await db.execute(
        select(func.count(models.Project.id))
        .where(models.Project.workspace_id == ws_uuid)
    )
    total_projects = projects_count_result.scalar() or 0
    
    # Active jobs count
    active_jobs_res = await db.execute(
        select(func.count(models.TranslationJob.id))
        .join(models.Subtitle, models.TranslationJob.track_id == models.Subtitle.id)
        .join(models.VideoClip, models.Subtitle.video_clip_id == models.VideoClip.id)
        .join(models.Scene, models.VideoClip.scene_id == models.Scene.id)
        .join(models.Project, models.Scene.project_id == models.Project.id)
        .where(
            models.Project.workspace_id == ws_uuid,
            models.TranslationJob.status.in_(["pending", "running", "preparing", "retrying", "queued", "CREATED"])
        )
    )
    active_jobs = active_jobs_res.scalar() or 0

    # Completed jobs count
    completed_jobs_res = await db.execute(
        select(func.count(models.TranslationJob.id))
        .join(models.Subtitle, models.TranslationJob.track_id == models.Subtitle.id)
        .join(models.VideoClip, models.Subtitle.video_clip_id == models.VideoClip.id)
        .join(models.Scene, models.VideoClip.scene_id == models.Scene.id)
        .join(models.Project, models.Scene.project_id == models.Project.id)
        .where(
            models.Project.workspace_id == ws_uuid,
            models.TranslationJob.status.in_(["completed", "COMPLETED"])
        )
    )
    completed_jobs = completed_jobs_res.scalar() or 0

    # Failed jobs count
    failed_jobs_res = await db.execute(
        select(func.count(models.TranslationJob.id))
        .join(models.Subtitle, models.TranslationJob.track_id == models.Subtitle.id)
        .join(models.VideoClip, models.Subtitle.video_clip_id == models.VideoClip.id)
        .join(models.Scene, models.VideoClip.scene_id == models.Scene.id)
        .join(models.Project, models.Scene.project_id == models.Project.id)
        .where(
            models.Project.workspace_id == ws_uuid,
            models.TranslationJob.status.in_(["failed", "FAILED"])
        )
    )
    failed_jobs = failed_jobs_res.scalar() or 0

    # Storage usage bytes
    quota_res = await db.execute(
        select(models.WorkspaceQuota).where(models.WorkspaceQuota.workspace_id == ws_uuid)
    )
    quota = quota_res.scalars().first()
    storage_used_bytes = quota.storage_used_bytes if quota else 0

    # Files count (storage nodes of type file)
    files_count_res = await db.execute(
        select(func.count(models.StorageNode.id))
        .where(
            models.StorageNode.workspace_id == ws_uuid,
            models.StorageNode.type == "file"
        )
    )
    total_files = files_count_res.scalar() or 0
    
    return {
        "workspace_name": workspace.name,
        "credits": workspace.credits,
        "total_projects": total_projects,
        "total_files": total_files,
        "active_jobs_count": active_jobs,
        "completed_jobs_count": completed_jobs,
        "failed_jobs_count": failed_jobs,
        "storage_used_bytes": storage_used_bytes
    }

