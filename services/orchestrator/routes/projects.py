from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user

router = APIRouter(prefix="/projects", tags=["Project Manager"])

@router.get("", response_model=List[schemas.ProjectResponse])
async def list_projects(
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Retrieve projects matching workspaces using a JOIN query
    query = (
        select(models.Project)
        .join(models.WorkspaceMember, models.WorkspaceMember.workspace_id == models.Project.workspace_id)
        .where(models.WorkspaceMember.user_id == current_user.id)
        .order_by(models.Project.created_at.desc())
    )
    projects_result = await db.execute(query)
    return projects_result.scalars().all()

@router.post("", response_model=schemas.ProjectResponse, status_code=status.HTTP_201_CREATED)
async def create_project(
    payload: schemas.ProjectCreate,
    workspace_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify user is a member of the workspace and has creator or higher permissions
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
    
    # Check permissions (Owner, Admin, Manager, Editor, Creator are allowed, but Guest and Reviewer are not)
    if membership.role in ["Reviewer", "Guest", "Voice Actor"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Insufficient privileges to create projects"
        )
    
    new_project = models.Project(
        workspace_id=workspace_id,
        name=payload.name,
        description=payload.description,
        aspect_ratio=payload.aspect_ratio
    )
    db.add(new_project)
    await db.commit()
    await db.refresh(new_project)
    return new_project

@router.put("/{id}/settings", response_model=schemas.ProjectResponse)
async def update_project_settings(
    id: str,
    payload: schemas.ProjectCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Check if project exists
    result = await db.execute(select(models.Project).where(models.Project.id == id))
    project = result.scalars().first()
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
        
    # Check membership and edit permissions in parent workspace
    membership_result = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == project.workspace_id,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    membership = membership_result.scalars().first()
    if not membership or membership.role in ["Reviewer", "Guest", "Voice Actor", "Translator"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Insufficient privileges to modify project configurations"
        )
        
    project.name = payload.name
    project.description = payload.description
    project.aspect_ratio = payload.aspect_ratio
    
    await db.commit()
    await db.refresh(project)
    return project


# ---------------------------------------------------------------------------
# Media Asset Library Endpoints
# ---------------------------------------------------------------------------

@router.post("/{id}/assets", response_model=schemas.MediaAssetResponse, status_code=status.HTTP_201_CREATED)
async def create_project_asset(
    id: str,
    payload: schemas.MediaAssetCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Register a new media asset under the specified project."""
    # Check if project exists
    result = await db.execute(select(models.Project).where(models.Project.id == id))
    project = result.scalars().first()
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
        
    # Check membership permissions in workspace
    membership_result = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == project.workspace_id,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    membership = membership_result.scalars().first()
    if not membership or membership.role in ["Reviewer", "Guest"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Insufficient privileges to upload project assets"
        )
        
    new_asset = models.MediaAsset(
        project_id=project.id,
        file_url=payload.file_url,
        file_type=payload.file_type,
        filename=payload.filename,
        duration_seconds=payload.duration_seconds,
        seed=payload.seed
    )
    db.add(new_asset)
    await db.commit()
    await db.refresh(new_asset)
    return new_asset


@router.get("/{id}/assets", response_model=list[schemas.MediaAssetResponse])
async def list_project_assets(
    id: str,
    file_type: str = None,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieve all media assets associated with a project."""
    # Check if project exists
    result = await db.execute(select(models.Project).where(models.Project.id == id))
    project = result.scalars().first()
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
        
    # Check membership in workspace
    membership_result = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == project.workspace_id,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    membership = membership_result.scalars().first()
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Not a member of the project workspace"
        )
        
    query = select(models.MediaAsset).where(models.MediaAsset.project_id == project.id)
    if file_type:
        query = query.where(models.MediaAsset.file_type == file_type)
        
    assets_result = await db.execute(query)
    return assets_result.scalars().all()


# ---------------------------------------------------------------------------
# Storyboard Generation Endpoint
# ---------------------------------------------------------------------------
import random
import uuid

@router.post("/{id}/storyboard/generate", response_model=schemas.MediaAssetResponse, status_code=status.HTTP_201_CREATED)
async def generate_storyboard_image(
    id: str,
    payload: schemas.StoryboardGeneratePayload,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Call diffusion proxy (mocked SDXL/Fal.ai) to generate scene storyboard panels."""
    # Check if project exists
    result = await db.execute(select(models.Project).where(models.Project.id == id))
    project = result.scalars().first()
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
        
    # Check membership permissions in workspace
    membership_result = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == project.workspace_id,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    membership = membership_result.scalars().first()
    if not membership or membership.role in ["Reviewer", "Guest"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Insufficient privileges to generate storyboard assets"
        )
        
    generated_seed = payload.seed if payload.seed is not None else random.randint(100000, 999999)
    # Mock image URL from cloud repository
    mock_id = uuid.uuid4().hex[:8]
    mock_url = f"https://storage.googleapis.com/filmai-assets/storyboard_{mock_id}.jpg"
    
    new_asset = models.MediaAsset(
        project_id=project.id,
        file_url=mock_url,
        file_type="image",
        filename=payload.prompt,
        duration_seconds=0.0,
        seed=generated_seed
    )
    db.add(new_asset)
    await db.commit()
    await db.refresh(new_asset)
    return new_asset
