from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.services.workspace_audit_log import WorkspaceAuditLogService

router = APIRouter(prefix="/workspaces", tags=["Workspace Audit Logs"])

@router.post("/{workspace_id}/audit-logs", response_model=schemas.WorkspaceAuditLogResponse, status_code=status.HTTP_201_CREATED)
async def create_workspace_audit_log(
    workspace_id: str,
    payload: schemas.WorkspaceAuditLogCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Manually insert an audit log entry for a workspace action."""
    return await WorkspaceAuditLogService.log_action(
        db=db,
        workspace_id=workspace_id,
        user_id=current_user.id,
        action=payload.action,
        details=payload.details
    )

@router.get("/{workspace_id}/audit-logs", response_model=List[schemas.WorkspaceAuditLogResponse])
async def list_workspace_audit_logs(
    workspace_id: str,
    limit: int = 100,
    offset: int = 0,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieve audit logs for a workspace. Restricted to workspace Admin or Owner."""
    return await WorkspaceAuditLogService.list_logs(
        db=db,
        workspace_id=workspace_id,
        current_user=current_user,
        limit=limit,
        offset=offset
    )
