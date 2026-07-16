from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List
import uuid

from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user

router = APIRouter(prefix="/versions", tags=["Version History Control"])

@router.post("", response_model=schemas.VersionSnapshotResponse, status_code=status.HTTP_201_CREATED)
async def create_version_snapshot(
    payload: schemas.VersionSnapshotCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Creates a new content version snapshot for Screenplay or Subtitle."""
    entity_uuid = uuid.UUID(payload.entity_id)

    # 1. Determine next version number
    version_res = await db.execute(
        select(models.VersionSnapshot)
        .where(
            models.VersionSnapshot.entity_type == payload.entity_type.lower(),
            models.VersionSnapshot.entity_id == entity_uuid
        )
        .order_by(models.VersionSnapshot.version_number.desc())
    )
    latest = version_res.scalars().first()
    next_ver = 1 if not latest else latest.version_number + 1

    # 2. Verify target entity existence
    if payload.entity_type.lower() == "subtitle":
        sub_res = await db.execute(select(models.Subtitle).where(models.Subtitle.id == entity_uuid))
        if not sub_res.scalars().first():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subtitle target not found.")
    elif payload.entity_type.lower() == "screenplay":
        scr_res = await db.execute(select(models.Screenplay).where(models.Screenplay.id == entity_uuid))
        if not scr_res.scalars().first():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Screenplay target not found.")
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported entity type.")

    # 3. Create snapshot record
    from datetime import datetime, timezone
    new_snapshot = models.VersionSnapshot(
        id=uuid.uuid4(),
        entity_type=payload.entity_type.lower(),
        entity_id=entity_uuid,
        version_number=next_ver,
        content_snapshot=payload.content_snapshot,
        created_by=current_user.id,
        created_at=datetime.now(timezone.utc).replace(tzinfo=None)
    )
    db.add(new_snapshot)
    await db.commit()
    await db.refresh(new_snapshot)
    return new_snapshot


@router.get("", response_model=List[schemas.VersionSnapshotResponse])
async def list_version_snapshots(
    entity_type: str,
    entity_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Lists all historical snapshot versions of a screenplay or subtitle track."""
    entity_uuid = uuid.UUID(entity_id)
    res = await db.execute(
        select(models.VersionSnapshot)
        .where(
            models.VersionSnapshot.entity_type == entity_type.lower(),
            models.VersionSnapshot.entity_id == entity_uuid
        )
        .order_by(models.VersionSnapshot.version_number.desc())
    )
    return res.scalars().all()


@router.post("/{snapshot_id}/restore", status_code=status.HTTP_200_OK)
async def restore_version_snapshot(
    snapshot_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Restores the screenplay or subtitle track contents to a historical version snapshot."""
    snapshot_uuid = uuid.UUID(snapshot_id)
    res = await db.execute(
        select(models.VersionSnapshot).where(models.VersionSnapshot.id == snapshot_uuid)
    )
    snapshot = res.scalars().first()
    if not snapshot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Snapshot not found.")

    if snapshot.entity_type == "subtitle":
        sub_res = await db.execute(select(models.Subtitle).where(models.Subtitle.id == snapshot.entity_id))
        subtitle = sub_res.scalars().first()
        if not subtitle:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target subtitle not found.")
        subtitle.srt_content = snapshot.content_snapshot
        
    elif snapshot.entity_type == "screenplay":
        scr_res = await db.execute(select(models.Screenplay).where(models.Screenplay.id == snapshot.entity_id))
        screenplay = scr_res.scalars().first()
        if not screenplay:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target screenplay not found.")
        screenplay.content = snapshot.content_snapshot
        
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported entity type.")

    await db.commit()
    return {
        "status": "success",
        "message": f"Successfully restored {snapshot.entity_type} to version {snapshot.version_number}."
    }
