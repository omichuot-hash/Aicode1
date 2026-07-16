from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List, Optional
import uuid

from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.chinese_vietnamese import (
    apply_name_dict, apply_cultivation_dict,
    apply_relationship_dict, apply_place_dict
)

router = APIRouter(prefix="/dictionaries", tags=["Xianxia Dictionaries"])

# ─────────────────────────────────────────────────────────────────
# 1. TRANSLATION / LOOKUP API
# ─────────────────────────────────────────────────────────────────

from services.orchestrator.chinese_vietnamese import UnifiedTranslationEngine

@router.post("/translate-text", status_code=status.HTTP_200_OK)
async def translate_text_with_dictionaries(
    text: str,
    workspace_id: Optional[str] = None,
    use_name: bool = True,
    use_cultivation: bool = True,
    use_relationship: bool = True,
    use_place: bool = True,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Applies unified translation engine (token protection, custom glossary,
    and static dictionaries) to return fully mapped text and audit replacement logs.
    """
    # 1. Load custom workspace glossary if provided
    custom_glossary = {}
    if workspace_id:
        try:
            ws_uuid = uuid.UUID(workspace_id)
            # Find all active glossaries and their entries for this workspace
            glossary_res = await db.execute(
                select(models.GlossaryEntry)
                .join(models.Glossary, models.GlossaryEntry.glossary_id == models.Glossary.id)
                .where(models.Glossary.workspace_id == ws_uuid)
            )
            entries = glossary_res.scalars().all()
            for e in entries:
                custom_glossary[e.source_text] = (e.target_text, e.priority)
        except Exception:
            # Silent fallback to static dictionaries if database fails
            pass

    engine = UnifiedTranslationEngine(custom_glossary=custom_glossary)
    result = engine.translate(
        text=text,
        use_name=use_name,
        use_cultivation=use_cultivation,
        use_relationship=use_relationship,
        use_place=use_place
    )
    
    # Backward compatibility wrapper: make sure both schemas exist
    return {
        "original": text,
        "translated": result["processedText"],
        "originalText": result["originalText"],
        "processedText": result["processedText"],
        "replacements": result["replacements"],
        "dictionarySources": result["dictionarySources"],
        "warnings": result["warnings"],
        "processingTimeMs": result["processingTimeMs"]
    }



# ─────────────────────────────────────────────────────────────────
# 2. NAME DICTIONARY CRUD
# ─────────────────────────────────────────────────────────────────

@router.post("/names", response_model=schemas.NameDictionaryEntryResponse, status_code=status.HTTP_201_CREATED)
async def add_name_entry(
    workspace_id: str,
    payload: schemas.NameDictionaryEntryCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify workspace membership
    ws_uuid = uuid.UUID(workspace_id)
    member_res = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == ws_uuid,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    if not member_res.scalars().first():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this workspace.")

    # Duplicate source_name check in the same workspace
    dup_res = await db.execute(
        select(models.NameDictionaryEntry)
        .where(
            models.NameDictionaryEntry.workspace_id == ws_uuid,
            models.NameDictionaryEntry.source_name == payload.source_name
        )
    )
    if dup_res.scalars().first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Entry with source name '{payload.source_name}' already exists in this workspace."
        )

    from datetime import datetime, timezone
    new_entry = models.NameDictionaryEntry(
        id=uuid.uuid4(),
        workspace_id=ws_uuid,
        source_name=payload.source_name,
        target_name=payload.target_name,
        description=payload.description,
        created_at=datetime.now(timezone.utc).replace(tzinfo=None)
    )
    db.add(new_entry)
    await db.commit()
    return new_entry


@router.put("/names/{entry_id}", response_model=schemas.NameDictionaryEntryResponse)
async def update_name_entry(
    entry_id: str,
    payload: schemas.NameDictionaryEntryCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    entry_uuid = uuid.UUID(entry_id)
    entry_res = await db.execute(
        select(models.NameDictionaryEntry).where(models.NameDictionaryEntry.id == entry_uuid)
    )
    entry = entry_res.scalars().first()
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dictionary entry not found.")

    # Verify workspace membership
    member_res = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == entry.workspace_id,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    if not member_res.scalars().first():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    # Check duplicates if source_name changed
    if entry.source_name != payload.source_name:
        dup_res = await db.execute(
            select(models.NameDictionaryEntry)
            .where(
                models.NameDictionaryEntry.workspace_id == entry.workspace_id,
                models.NameDictionaryEntry.source_name == payload.source_name
            )
        )
        if dup_res.scalars().first():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Another entry with source name '{payload.source_name}' already exists."
            )

    entry.source_name = payload.source_name
    entry.target_name = payload.target_name
    entry.description = payload.description
    
    await db.commit()
    await db.refresh(entry)
    return entry



@router.get("/names", response_model=List[schemas.NameDictionaryEntryResponse])
async def list_name_entries(
    workspace_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    ws_uuid = uuid.UUID(workspace_id)
    # Verify workspace membership
    member_res = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == ws_uuid,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    if not member_res.scalars().first():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    entries_res = await db.execute(
        select(models.NameDictionaryEntry).where(models.NameDictionaryEntry.workspace_id == ws_uuid)
    )
    return entries_res.scalars().all()


@router.delete("/names/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_name_entry(
    entry_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    entry_uuid = uuid.UUID(entry_id)
    entry_res = await db.execute(
        select(models.NameDictionaryEntry).where(models.NameDictionaryEntry.id == entry_uuid)
    )
    entry = entry_res.scalars().first()
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dictionary entry not found.")

    # Verify membership
    member_res = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == entry.workspace_id,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    if not member_res.scalars().first():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    await db.delete(entry)
    await db.commit()
    return None
