from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from pydantic import BaseModel
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user
import uuid

router = APIRouter(prefix="/characters", tags=["Character Studio"])

class CharacterCreatePayload(BaseModel):
    project_id: str
    name: str
    gender: Optional[str] = None
    voice_profile_id: Optional[str] = None
    description: Optional[str] = None
    voice_settings: Optional[dict] = None
    character_metadata: Optional[dict] = None

class GeneratePromptPayload(BaseModel):
    pose: Optional[str] = None
    expression: Optional[str] = None
    outfit: Optional[str] = None
    lighting: Optional[str] = None

@router.post("", response_model=schemas.CharacterResponse, status_code=status.HTTP_201_CREATED)
async def create_character(
    payload: CharacterCreatePayload,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Create a new character cards profile inside the studio database."""
    proj_uuid = uuid.UUID(payload.project_id)
    # Check parent project membership
    res = await db.execute(select(models.Project).where(models.Project.id == proj_uuid))
    project = res.scalars().first()
    if not project:
         raise HTTPException(status_code=404, detail="Parent project not found.")
         
    # Instantiate character card
    char = models.Character(
        project_id=proj_uuid,
        name=payload.name,
        gender=payload.gender,
        voice_profile_id=payload.voice_profile_id,
        description=payload.description,
        voice_settings=payload.voice_settings,
        character_metadata=payload.character_metadata or {
            "reference_images": [],
            "pose_library": ["standing", "sitting", "running"],
            "expression_library": ["neutral", "happy", "intense"],
            "outfit_library": ["casual default", "formal suite"],
            "consistency_score": 95,
            "relationships": [],
            "tags": ["primary", "protagonist"],
            "memory": "Born in Zephyr City, loves flying."
        }
    )
    db.add(char)
    await db.commit()
    await db.refresh(char)
    return char

@router.get("/project/{project_id}", response_model=List[schemas.CharacterResponse])
async def list_project_characters(
    project_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieve all character card details registered under a project."""
    proj_uuid = uuid.UUID(project_id)
    res = await db.execute(
        select(models.Character)
        .where(models.Character.project_id == proj_uuid)
        .order_by(models.Character.name.asc())
    )
    return res.scalars().all()

@router.get("/{id}", response_model=schemas.CharacterResponse)
async def get_character_details(
    id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Fetch detail properties of a single character card."""
    char_uuid = uuid.UUID(id)
    res = await db.execute(select(models.Character).where(models.Character.id == char_uuid))
    char = res.scalars().first()
    if not char:
        raise HTTPException(status_code=404, detail="Character not found.")
    return char

@router.put("/{id}", response_model=schemas.CharacterResponse)
async def update_character(
    id: str,
    payload: CharacterCreatePayload,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Update libraries, pose lists, outfits description or consistency parameters."""
    char_uuid = uuid.UUID(id)
    res = await db.execute(select(models.Character).where(models.Character.id == char_uuid))
    char = res.scalars().first()
    if not char:
        raise HTTPException(status_code=404, detail="Character not found.")
        
    char.name = payload.name
    char.gender = payload.gender
    char.voice_profile_id = payload.voice_profile_id
    char.description = payload.description
    char.voice_settings = payload.voice_settings
    char.character_metadata = payload.character_metadata
    
    await db.commit()
    await db.refresh(char)
    return char

@router.post("/{id}/generate-prompt")
async def generate_prompt(
    id: str,
    payload: GeneratePromptPayload,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Consistency Engine & Prompt Builder: Compiles features into highly consistent frame prompt strings."""
    char_uuid = uuid.UUID(id)
    res = await db.execute(select(models.Character).where(models.Character.id == char_uuid))
    char = res.scalars().first()
    if not char:
        raise HTTPException(status_code=404, detail="Character not found.")
        
    # Extract prompt features
    desc = char.description or ""
    gender = char.gender or "person"
    pose = payload.pose or "standing neutral pose"
    expression = payload.expression or "neutral expression"
    outfit = payload.outfit or "default outfit"
    lighting = payload.lighting or "cinematic lighting"
    
    compiled_prompt = (
        f"A cinematic high-quality rendering of {char.name}, a {gender}. "
        f"Character physical description: {desc}. "
        f"Pose description: {pose}, facial expression: {expression}. "
        f"Wearing outfit: {outfit}. Lighting setup: {lighting}. "
        f"Hyperrealistic, locked face seed consistency --character-ref."
    )
    return {
        "character_name": char.name,
        "compiled_prompt": compiled_prompt
    }

@router.get("/search/query", response_model=List[schemas.CharacterResponse])
async def search_characters(
    project_id: str,
    tag: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Character Search Engine: Filters cards based on project tags."""
    proj_uuid = uuid.UUID(project_id)
    res = await db.execute(
        select(models.Character)
        .where(models.Character.project_id == proj_uuid)
    )
    all_chars = res.scalars().all()
    
    matched = []
    tag_lower = tag.lower()
    for char in all_chars:
        meta = char.character_metadata or {}
        tags = [t.lower() for t in meta.get("tags", [])]
        name = char.name.lower()
        if tag_lower in tags or tag_lower in name:
            matched.append(char)
            
    return matched
