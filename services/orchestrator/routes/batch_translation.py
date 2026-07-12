from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List
import uuid

from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.chinese_vietnamese.queue_worker import translation_worker

router = APIRouter(prefix="/translation", tags=["Translation Core Orchestration"])

@router.post("/pause", status_code=status.HTTP_200_OK)
async def pause_translation_batch(
    batch_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Pauses segment consumption for a running translation batch."""
    batch_uuid = uuid.UUID(batch_id)
    res = await db.execute(
        select(models.TranslationBatch).where(models.TranslationBatch.id == batch_uuid)
    )
    batch = res.scalars().first()
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Translation batch not found.")

    batch.status = "PAUSED"
    await db.commit()
    
    # Toggle flag in active queue worker
    translation_worker.active_batches[batch_uuid] = "paused"
    return {"status": "PAUSED", "batch_id": batch_id}


@router.post("/resume", status_code=status.HTTP_200_OK)
async def resume_translation_batch(
    batch_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Resumes segment consumption for a paused translation batch."""
    batch_uuid = uuid.UUID(batch_id)
    res = await db.execute(
        select(models.TranslationBatch).where(models.TranslationBatch.id == batch_uuid)
    )
    batch = res.scalars().first()
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Translation batch not found.")

    batch.status = "RESUMED"
    await db.commit()
    
    # Toggle flag in active queue worker
    translation_worker.active_batches[batch_uuid] = "running"
    return {"status": "RESUMED", "batch_id": batch_id}


@router.post("/cancel", status_code=status.HTTP_200_OK)
async def cancel_translation_batch(
    batch_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Cancels a translation batch and stops its worker queue segments."""
    batch_uuid = uuid.UUID(batch_id)
    res = await db.execute(
        select(models.TranslationBatch).where(models.TranslationBatch.id == batch_uuid)
    )
    batch = res.scalars().first()
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Translation batch not found.")

    batch.status = "CANCELLED"
    await db.commit()
    
    # Set cancel flag in queue worker to drop remaining segments of this batch
    translation_worker.active_batches[batch_uuid] = "cancelled"
    return {"status": "CANCELLED", "batch_id": batch_id}


@router.get("/history", response_model=List[schemas.TranslationJobResponse])
async def get_translation_history(
    workspace_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieves list of all past translation jobs in the workspace."""
    ws_uuid = uuid.UUID(workspace_id)
    
    # Join on Subtitle track references to verify workspace boundaries
    res = await db.execute(
        select(models.TranslationJob)
        .join(models.Subtitle, models.TranslationJob.track_id == models.Subtitle.id)
        .join(models.VideoClip, models.Subtitle.video_clip_id == models.VideoClip.id)
        .join(models.Project, models.VideoClip.scene_id == models.Scene.id)
        .where(models.Project.workspace_id == ws_uuid)
    )
    return res.scalars().all()
