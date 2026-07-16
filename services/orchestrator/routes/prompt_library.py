from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List, Optional
import uuid

from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user

router = APIRouter(prefix="/prompt-library", tags=["Prompt Library Manager"])

@router.get("", response_model=List[schemas.PromptTemplateResponse])
async def list_prompt_templates(
    workspace_id: str,
    category: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieves all prompt templates within the specified workspace scope."""
    ws_uuid = uuid.UUID(workspace_id)
    query = select(models.PromptTemplate).where(models.PromptTemplate.workspace_id == ws_uuid)
    
    if category:
        query = query.where(models.PromptTemplate.category == category.lower())

    res = await db.execute(query)
    return res.scalars().all()


@router.post("", response_model=schemas.PromptTemplateResponse, status_code=status.HTTP_201_CREATED)
async def create_prompt_template(
    payload: schemas.PromptTemplateCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Creates a new prompt template with custom variable placeholder support."""
    ws_uuid = uuid.UUID(payload.workspace_id)
    
    # Verify workspace membership
    member_res = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == ws_uuid,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    if not member_res.scalars().first():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this workspace.")

    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    new_template = models.PromptTemplate(
        id=uuid.uuid4(),
        workspace_id=ws_uuid,
        name=payload.name,
        category=payload.category.lower(),
        prompt_text=payload.prompt_text,
        version=1,
        variables=payload.variables,
        is_default=False,
        is_active=True,
        created_at=now,
        updated_at=now
    )
    db.add(new_template)
    await db.commit()
    await db.refresh(new_template)
    return new_template


@router.patch("/{template_id}", response_model=schemas.PromptTemplateResponse)
async def update_prompt_template(
    template_id: str,
    payload: schemas.PromptTemplateUpdate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Updates properties, version, or default activation flags of a template."""
    tmpl_uuid = uuid.UUID(template_id)
    res = await db.execute(
        select(models.PromptTemplate).where(models.PromptTemplate.id == tmpl_uuid)
    )
    template = res.scalars().first()
    if not template:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prompt template not found.")

    if payload.name is not None:
        template.name = payload.name
    if payload.prompt_text is not None:
        template.prompt_text = payload.prompt_text
        template.version += 1  # Auto increment version on text updates
    if payload.is_active is not None:
        template.is_active = payload.is_active
        
    if payload.is_default is not None:
        template.is_default = payload.is_default
        if payload.is_default:
            # Turn off other default templates within the same workspace and category
            await db.execute(
                models.PromptTemplate.__table__.update()
                .where(
                    models.PromptTemplate.workspace_id == template.workspace_id,
                    models.PromptTemplate.category == template.category,
                    models.PromptTemplate.id != tmpl_uuid
                )
                .values(is_default=False)
            )

    from datetime import datetime, timezone
    template.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    await db.commit()
    await db.refresh(template)
    return template


@router.delete("/{template_id}", status_code=status.HTTP_200_OK)
async def delete_prompt_template(
    template_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Deletes a template entry."""
    tmpl_uuid = uuid.UUID(template_id)
    res = await db.execute(
        select(models.PromptTemplate).where(models.PromptTemplate.id == tmpl_uuid)
    )
    template = res.scalars().first()
    if not template:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prompt template not found.")

    await db.delete(template)
    await db.commit()
    return {"status": "success", "message": "Prompt template deleted successfully."}


@router.post("/{template_id}/clone", response_model=schemas.PromptTemplateResponse, status_code=status.HTTP_201_CREATED)
async def clone_prompt_template(
    template_id: str,
    target_workspace_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Clones an existing prompt template into a different target workspace."""
    tmpl_uuid = uuid.UUID(template_id)
    target_ws_uuid = uuid.UUID(target_workspace_id)

    res = await db.execute(
        select(models.PromptTemplate).where(models.PromptTemplate.id == tmpl_uuid)
    )
    template = res.scalars().first()
    if not template:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prompt template not found.")

    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    cloned = models.PromptTemplate(
        id=uuid.uuid4(),
        workspace_id=target_ws_uuid,
        name=f"Copy of {template.name}",
        category=template.category,
        prompt_text=template.prompt_text,
        version=getattr(template, "version", 1) or 1,
        variables=template.variables,
        is_default=False,
        is_active=True,
        created_at=now,
        updated_at=now
    )
    db.add(cloned)
    await db.commit()
    await db.refresh(cloned)
    return cloned
