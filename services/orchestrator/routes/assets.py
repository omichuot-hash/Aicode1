from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List, Optional
import uuid

from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user

router = APIRouter(prefix="/assets", tags=["Asset Manager"])

@router.get("", response_model=List[schemas.AssetMetadataResponse])
async def list_assets(
    workspace_id: str,
    tag: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieves all assets filtered by tags and workspace scope."""
    ws_uuid = uuid.UUID(workspace_id)
    
    # Select metadata records joined on storage nodes to enforce workspace boundaries
    query = select(models.AssetMetadata).join(
        models.StorageNode,
        models.AssetMetadata.storage_node_id == models.StorageNode.id
    ).where(models.StorageNode.workspace_id == ws_uuid)

    if tag:
        query = query.where(models.AssetMetadata.tags.like(f"%{tag}%"))

    res = await db.execute(query)
    return res.scalars().all()


@router.post("", response_model=schemas.AssetMetadataResponse, status_code=status.HTTP_201_CREATED)
async def create_asset_metadata(
    payload: schemas.AssetMetadataCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Registers technical metadata and categorization tags for a storage node."""
    node_uuid = uuid.UUID(payload.storage_node_id)
    
    # Check storage node exists
    node_res = await db.execute(
        select(models.StorageNode).where(models.StorageNode.id == node_uuid)
    )
    node = node_res.scalars().first()
    if not node:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reference storage node file not found."
        )

    # Check duplicate
    dup_res = await db.execute(
        select(models.AssetMetadata).where(models.AssetMetadata.storage_node_id == node_uuid)
    )
    dup = dup_res.scalars().first()
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    if dup:
        # Update existing
        if payload.tags is not None:
            dup.tags = payload.tags
        if payload.duration_seconds is not None:
            dup.duration_seconds = payload.duration_seconds
        if payload.resolution is not None:
            dup.resolution = payload.resolution
        dup.updated_at = now
        await db.commit()
        return dup

    new_meta = models.AssetMetadata(
        id=uuid.uuid4(),
        storage_node_id=node_uuid,
        tags=payload.tags,
        duration_seconds=payload.duration_seconds,
        resolution=payload.resolution,
        updated_at=now
    )
    db.add(new_meta)
    await db.commit()
    return new_meta


@router.delete("/{asset_id}", status_code=status.HTTP_200_OK)
async def delete_asset_metadata(
    asset_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Deletes asset metadata records."""
    asset_uuid = uuid.UUID(asset_id)
    res = await db.execute(
        select(models.AssetMetadata).where(models.AssetMetadata.id == asset_uuid)
    )
    meta = res.scalars().first()
    if not meta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Asset metadata record not found."
        )

    await db.delete(meta)
    await db.commit()
    return {"status": "success", "message": "Asset metadata deleted successfully."}
