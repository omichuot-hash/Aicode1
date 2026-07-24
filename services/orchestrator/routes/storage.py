from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List, Optional
import uuid
import os
import shutil

from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user

router = APIRouter(prefix="/storage", tags=["Storage Manager & Quota"])

# Local mock storage upload path
UPLOAD_DIR = os.path.join("workspace", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Helper to load workspace quota or create default
async def get_or_create_quota(workspace_id: uuid.UUID, db: AsyncSession) -> models.WorkspaceQuota:
    res = await db.execute(
        select(models.WorkspaceQuota).where(models.WorkspaceQuota.workspace_id == workspace_id)
    )
    quota = res.scalars().first()
    if not quota:
        quota = models.WorkspaceQuota(
            workspace_id=workspace_id,
            storage_limit_bytes=10 * 1024 * 1024 * 1024, # 10 GB
            storage_used_bytes=0
        )
        db.add(quota)
        await db.commit()
        await db.refresh(quota)
    return quota

# ─────────────────────────────────────────────────────────────────
# STORAGE ENDPOINTS
# ─────────────────────────────────────────────────────────────────

@router.get("/nodes", response_model=List[schemas.StorageNodeResponse])
async def list_storage_nodes(
    workspace_id: str,
    parent_id: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Lists folders and files in workspace virtual directory tree."""
    ws_uuid = uuid.UUID(workspace_id)
    query = select(models.StorageNode).where(models.StorageNode.workspace_id == ws_uuid)
    
    if parent_id:
        query = query.where(models.StorageNode.parent_id == uuid.UUID(parent_id))
    else:
        query = query.where(models.StorageNode.parent_id.is_(None))

    res = await db.execute(query)
    return res.scalars().all()


@router.post("/nodes", response_model=schemas.StorageNodeResponse, status_code=status.HTTP_201_CREATED)
async def create_storage_node(
    payload: schemas.StorageNodeCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Creates a virtual node folder or file entry in storage tree."""
    ws_uuid = uuid.UUID(payload.workspace_id)
    parent_uuid = uuid.UUID(payload.parent_id) if payload.parent_id else None

    # Check quota limit
    quota = await get_or_create_quota(ws_uuid, db)
    if payload.file_size_bytes and (quota.storage_used_bytes + payload.file_size_bytes > quota.storage_limit_bytes):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Storage quota exceeded for this workspace."
        )

    # Initialize created_at
    from datetime import datetime, timezone
    new_node = models.StorageNode(
        id=uuid.uuid4(),
        workspace_id=ws_uuid,
        parent_id=parent_uuid,
        name=payload.name,
        type=payload.type,
        file_path=f"/storage/{payload.name}" if payload.type == "file" else None,
        file_size_bytes=payload.file_size_bytes,
        mime_type=payload.mime_type,
        created_at=datetime.now(timezone.utc).replace(tzinfo=None)
    )
    
    # Update quota if it is a file
    if payload.type == "file" and payload.file_size_bytes:
        quota.storage_used_bytes += payload.file_size_bytes

    db.add(new_node)
    await db.commit()
    return new_node


@router.post("/upload/chunk", status_code=status.HTTP_200_OK)
async def upload_chunk(
    flow_identifier: str = Form(...),
    chunk_index: int = Form(...),
    total_chunks: int = Form(...),
    workspace_id: str = Form(...),
    filename: str = Form(...),
    chunk: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Receives file chunk sequentially, saves locally,
    and merges chunks when all parts are uploaded.
    Also validates and updates workspace storage quota.
    """
    ws_uuid = uuid.UUID(workspace_id)
    temp_flow_dir = os.path.join(UPLOAD_DIR, flow_identifier)
    os.makedirs(temp_flow_dir, exist_ok=True)

    # Save current chunk to local filesystem
    chunk_path = os.path.join(temp_flow_dir, f"chunk_{chunk_index}")
    with open(chunk_path, "wb") as f:
        shutil.copyfileobj(chunk.file, f)

    # Check if all chunks received
    uploaded_chunks = len(os.listdir(temp_flow_dir))
    if uploaded_chunks == total_chunks:
        # Merge all chunks
        final_file_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4()}_{filename}")
        with open(final_file_path, "wb") as merged_file:
            for idx in range(total_chunks):
                part_path = os.path.join(temp_flow_dir, f"chunk_{idx}")
                with open(part_path, "rb") as part_file:
                    merged_file.write(part_file.read())
        
        # Clean up chunk directory
        shutil.rmtree(temp_flow_dir)
        
        # Calculate final size
        file_size = os.path.getsize(final_file_path)

        # Quota verification
        quota = await get_or_create_quota(ws_uuid, db)
        if quota.storage_used_bytes + file_size > quota.storage_limit_bytes:
            # Delete file
            if os.path.exists(final_file_path):
                os.remove(final_file_path)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Workspace storage quota exceeded. Upload rejected."
            )

        # Create database file record
        from datetime import datetime, timezone
        new_node = models.StorageNode(
            id=uuid.uuid4(),
            workspace_id=ws_uuid,
            name=filename,
            type="file",
            file_path=final_file_path,
            file_size_bytes=file_size,
            mime_type="application/octet-stream",
            created_at=datetime.now(timezone.utc).replace(tzinfo=None)
        )
        quota.storage_used_bytes += file_size
        db.add(new_node)
        await db.commit()

        return {
            "status": "completed",
            "message": "File chunked upload finished and merged successfully.",
            "node_id": str(new_node.id),
            "file_size": file_size
        }

    return {
        "status": "uploading",
        "message": f"Chunk {chunk_index}/{total_chunks} received successfully."
    }


@router.get("/quota", response_model=schemas.WorkspaceQuotaResponse)
async def get_workspace_quota(
    workspace_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieves current workspace limits and usage metrics."""
    ws_uuid = uuid.UUID(workspace_id)
    quota = await get_or_create_quota(ws_uuid, db)
    
    pct = 0.0
    if quota.storage_limit_bytes > 0:
        pct = round((quota.storage_used_bytes / quota.storage_limit_bytes) * 100.0, 2)

    return {
        "workspace_id": workspace_id,
        "storage_limit_bytes": quota.storage_limit_bytes,
        "storage_used_bytes": quota.storage_used_bytes,
        "percentage_used": pct
    }
