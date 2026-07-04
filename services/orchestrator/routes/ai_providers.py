from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models, auth_utils
from services.orchestrator.routes.auth import get_current_user

router = APIRouter(prefix="/ai-providers", tags=["AI Provider Center"])

@router.get("", response_model=List[schemas.AIProviderResponse])
async def list_ai_providers(
    workspace_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify workspace membership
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
        
    result = await db.execute(
        select(models.AIProvider)
        .where(models.AIProvider.workspace_id == workspace_id)
    )
    return result.scalars().all()

@router.post("", response_model=schemas.AIProviderResponse, status_code=status.HTTP_201_CREATED)
async def register_ai_provider(
    payload: schemas.AIProviderCreate,
    workspace_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify admin or owner permissions in workspace
    membership_result = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == workspace_id,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    membership = membership_result.scalars().first()
    if not membership or membership.role not in ["Owner", "Admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Only Owner or Admin can manage AI provider keys"
        )
        
    # Check if this provider already exists for the workspace
    existing_result = await db.execute(
        select(models.AIProvider)
        .where(
            models.AIProvider.workspace_id == workspace_id,
            models.AIProvider.provider_name == payload.provider_name
        )
    )
    provider = existing_result.scalars().first()
    
    encrypted_token = auth_utils.encrypt_key(payload.api_key)
    
    if provider:
        # Update existing keys
        provider.api_key_encrypted = encrypted_token
        provider.model_configs = payload.model_configs
    else:
        # Create new keys
        provider = models.AIProvider(
            workspace_id=workspace_id,
            provider_name=payload.provider_name,
            api_key_encrypted=encrypted_token,
            model_configs=payload.model_configs
        )
        db.add(provider)
        
    await db.commit()
    await db.refresh(provider)
    return provider

@router.get("/health")
async def check_providers_health(
    workspace_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify membership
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
            detail="Forbidden"
        )
        
    # Return mock latency stats for Phase 2 configs
    return [
        {"provider": "gemini", "status": "healthy", "latency_ms": 320},
        {"provider": "openai", "status": "healthy", "latency_ms": 480},
        {"provider": "ollama", "status": "offline", "latency_ms": 0}
    ]
