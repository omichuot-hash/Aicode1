from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func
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
    membership_result = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == workspace_id,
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
        select(models.Workspace).where(models.Workspace.id == workspace_id)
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
        .where(models.Project.workspace_id == workspace_id)
    )
    total_projects = projects_count_result.scalar() or 0
    
    # We can default active jobs to 0 for Phase 1 as queue systems aren't running yet
    return {
        "workspace_name": workspace.name,
        "credits": workspace.credits,
        "total_projects": total_projects,
        "active_jobs_count": 0,
        "completed_jobs_count": 0,
        "storage_used_bytes": 0
    }
