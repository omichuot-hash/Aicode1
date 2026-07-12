import uuid
from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator import models

class WorkspaceAuditLogRepository:
    @staticmethod
    async def create_log(
        db: AsyncSession,
        workspace_id: uuid.UUID,
        user_id: uuid.UUID,
        action: str,
        details: Optional[str] = None
    ) -> models.WorkspaceAuditLog:
        db_log = models.WorkspaceAuditLog(
            workspace_id=workspace_id,
            user_id=user_id,
            action=action,
            details=details
        )
        db.add(db_log)
        await db.commit()
        await db.refresh(db_log)
        return db_log

    @staticmethod
    async def get_logs_by_workspace(
        db: AsyncSession,
        workspace_id: uuid.UUID,
        limit: int = 100,
        offset: int = 0
    ) -> List[models.WorkspaceAuditLog]:
        query = (
            select(models.WorkspaceAuditLog)
            .where(models.WorkspaceAuditLog.workspace_id == workspace_id)
            .order_by(models.WorkspaceAuditLog.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        res = await db.execute(query)
        return res.scalars().all()
