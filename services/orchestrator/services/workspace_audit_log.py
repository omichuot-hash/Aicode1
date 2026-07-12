import uuid
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator import models
from services.orchestrator.repositories.workspace_audit_log import WorkspaceAuditLogRepository

class WorkspaceAuditLogService:
    @staticmethod
    async def log_action(
        db: AsyncSession,
        workspace_id: str,
        user_id: uuid.UUID,
        action: str,
        details: Optional[str] = None
    ) -> models.WorkspaceAuditLog:
        try:
            ws_uuid = uuid.UUID(workspace_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid workspace UUID format")

        # Verify user is a member of the workspace
        membership_res = await db.execute(
            select(models.WorkspaceMember)
            .where(
                models.WorkspaceMember.workspace_id == ws_uuid,
                models.WorkspaceMember.user_id == user_id
            )
        )
        membership = membership_res.scalars().first()
        if not membership:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: User is not a member of the workspace"
            )

        return await WorkspaceAuditLogRepository.create_log(
            db=db,
            workspace_id=ws_uuid,
            user_id=user_id,
            action=action,
            details=details
        )

    @staticmethod
    async def list_logs(
        db: AsyncSession,
        workspace_id: str,
        current_user: models.User,
        limit: int = 100,
        offset: int = 0
    ) -> List[models.WorkspaceAuditLog]:
        try:
            ws_uuid = uuid.UUID(workspace_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid workspace UUID format")

        # Verify current user's membership and check if role is Owner or Admin
        membership_res = await db.execute(
            select(models.WorkspaceMember)
            .where(
                models.WorkspaceMember.workspace_id == ws_uuid,
                models.WorkspaceMember.user_id == current_user.id
            )
        )
        membership = membership_res.scalars().first()
        if not membership:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: User is not a member of the workspace"
            )

        # Enforce case-insensitive comparison or support both capitalized and lowercase owner/admin roles
        role_upper = membership.role.upper()
        if role_upper not in ["OWNER", "ADMIN"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: Only Owner or Admin can access workspace audit logs"
            )

        return await WorkspaceAuditLogRepository.get_logs_by_workspace(
            db=db,
            workspace_id=ws_uuid,
            limit=limit,
            offset=offset
        )
