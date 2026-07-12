from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from pydantic import BaseModel
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user
import uuid
import random

router = APIRouter(prefix="/storyboards", tags=["Storyboard Studio"])

class StoryboardFrameCreate(BaseModel):
    project_id: str
    scene_id: Optional[str] = None
    shot_number: int
    prompt: str
    camera_angle: Optional[str] = None
    lens: Optional[str] = None
    movement: Optional[str] = None
    lighting: Optional[str] = None
    mood: Optional[str] = None
    seed: Optional[int] = None

@router.post("", response_model=schemas.StoryboardFrameResponse, status_code=status.HTTP_201_CREATED)
async def create_storyboard_frame(
    payload: StoryboardFrameCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Add a new shot or scene card frame inside the storyboard timeline."""
    proj_uuid = uuid.UUID(payload.project_id)
    scene_uuid = uuid.UUID(payload.scene_id) if payload.scene_id else None
    
    # Check parent project exists
    res = await db.execute(select(models.Project).where(models.Project.id == proj_uuid))
    project = res.scalars().first()
    if not project:
         raise HTTPException(status_code=404, detail="Parent project not found.")
         
    generated_seed = payload.seed if payload.seed is not None else random.randint(100000, 999999)
    # Mock visual representation URLs
    mock_id = uuid.uuid4().hex[:8]
    mock_url = f"https://storage.googleapis.com/filmai-assets/storyboard_{mock_id}.jpg"
    
    frame = models.StoryboardFrame(
        project_id=proj_uuid,
        scene_id=scene_uuid,
        shot_number=payload.shot_number,
        prompt=payload.prompt,
        camera_angle=payload.camera_angle or "medium wide",
        lens=payload.lens or "35mm anamorphic",
        movement=payload.movement or "static pan",
        lighting=payload.lighting or "high key sunset",
        mood=payload.mood or "dramatic cyberpunk",
        file_url=mock_url,
        seed=generated_seed,
        status="completed", # simulation queue resolves instantly
        version=1
    )
    
    db.add(frame)
    await db.commit()
    await db.refresh(frame)
    return frame

@router.get("/project/{project_id}", response_model=List[schemas.StoryboardFrameResponse])
async def list_project_storyboard_frames(
    project_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieve the sorted storyboard shot list timeline for a project."""
    proj_uuid = uuid.UUID(project_id)
    res = await db.execute(
        select(models.StoryboardFrame)
        .where(models.StoryboardFrame.project_id == proj_uuid)
        .order_by(models.StoryboardFrame.shot_number.asc())
    )
    return res.scalars().all()

@router.put("/{id}", response_model=schemas.StoryboardFrameResponse)
async def update_storyboard_frame(
    id: str,
    payload: StoryboardFrameCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Update configurations details (mood, lenses, angles) or trigger revisions."""
    frame_uuid = uuid.UUID(id)
    res = await db.execute(select(models.StoryboardFrame).where(models.StoryboardFrame.id == frame_uuid))
    frame = res.scalars().first()
    if not frame:
        raise HTTPException(status_code=404, detail="Storyboard frame not found.")
        
    frame.shot_number = payload.shot_number
    frame.prompt = payload.prompt
    frame.camera_angle = payload.camera_angle
    frame.lens = payload.lens
    frame.movement = payload.movement
    frame.lighting = payload.lighting
    frame.mood = payload.mood
    if payload.seed is not None:
         frame.seed = payload.seed
    frame.version += 1 # Increments revisions log version count
    
    await db.commit()
    await db.refresh(frame)
    return frame
