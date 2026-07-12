from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import Optional
import uuid
import time

from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.chinese_vietnamese.pipeline import ChineseVietnamesePipeline
from services.orchestrator.infrastructure.ai_provider_center import TextGenerationAdapter
from services.orchestrator.model_provider import ModelProviderGateway
from services.orchestrator.auth_utils import decrypt_key

router = APIRouter(prefix="/subtitles/pipeline", tags=["Subtitle Preprocessing Pipeline"])

# ─────────────────────────────────────────────────────────────────
# 1. PIPELINE ENDPOINTS
# ─────────────────────────────────────────────────────────────────

@router.post("/protect", response_model=schemas.PipelineProtectResponse, status_code=status.HTTP_200_OK)
async def protect_chinese_text(
    payload: schemas.PipelineProtectRequest,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Normalizes Chinese text, extracts known names/terms, and protects them 
    using context-aware brackets like [NAME_0].
    """
    custom_glossary = {}
    if payload.workspace_id:
        try:
            ws_uuid = uuid.UUID(payload.workspace_id)
            # Fetch custom terms from DB glossary
            glossary_res = await db.execute(
                select(models.GlossaryEntry)
                .join(models.Glossary, models.GlossaryEntry.glossary_id == models.Glossary.id)
                .where(models.Glossary.workspace_id == ws_uuid)
            )
            entries = glossary_res.scalars().all()
            for e in entries:
                custom_glossary[e.source_text] = (e.target_text, e.priority)
        except Exception:
            pass

    pipeline = ChineseVietnamesePipeline()
    protected_text, protection_map, entity_types = pipeline.protect(
        text=payload.text,
        custom_glossary=custom_glossary,
        use_name=payload.use_name,
        use_cultivation=payload.use_cultivation,
        use_relationship=payload.use_relationship,
        use_place=payload.use_place
    )

    return {
        "original_text": payload.text,
        "protected_text": protected_text,
        "protection_map": protection_map,
        "entity_types": entity_types
    }


@router.post("/restore", response_model=schemas.PipelineRestoreResponse, status_code=status.HTTP_200_OK)
async def restore_translated_text(
    payload: schemas.PipelineRestoreRequest,
    current_user: models.User = Depends(get_current_user)
):
    """
    Restores the placeholder tokens [NAME_N] with Vietnamese translations.
    Applies fuzzy corrections and validates target quality.
    """
    pipeline = ChineseVietnamesePipeline()
    final_text, warnings = pipeline.restore(
        translated_text=payload.translated_text,
        protection_map=payload.protection_map
    )
    return {
        "final_text": final_text,
        "warnings": warnings
    }


@router.post("/translate", response_model=schemas.PipelineTranslateResponse, status_code=status.HTTP_200_OK)
async def translate_with_pipeline(
    payload: schemas.PipelineTranslateRequest,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    End-to-End preprocessed translation.
    1. Normalizes and extracts placeholders.
    2. Builds prompt and sends to configured AI Workspace Provider.
    3. Restores placeholders from map.
    4. Validates final output quality.
    """
    start_time = time.time()
    
    # A. Preprocess & Protect
    custom_glossary = {}
    ws_uuid = None
    if payload.workspace_id:
        ws_uuid = uuid.UUID(payload.workspace_id)
        # Verify user belongs to workspace
        member_res = await db.execute(
            select(models.WorkspaceMember)
            .where(
                models.WorkspaceMember.workspace_id == ws_uuid,
                models.WorkspaceMember.user_id == current_user.id
            )
        )
        if not member_res.scalars().first():
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this workspace.")

        try:
            glossary_res = await db.execute(
                select(models.GlossaryEntry)
                .join(models.Glossary, models.GlossaryEntry.glossary_id == models.Glossary.id)
                .where(models.Glossary.workspace_id == ws_uuid)
            )
            entries = glossary_res.scalars().all()
            for e in entries:
                custom_glossary[e.source_text] = (e.target_text, e.priority)
        except Exception:
            pass

    pipeline = ChineseVietnamesePipeline()
    protected_text, protection_map, _entity_types = pipeline.protect(
        text=payload.text,
        custom_glossary=custom_glossary
    )

    # If no translation needed (e.g. empty)
    if not protected_text:
        return {
            "original_text": payload.text,
            "translated_text": "",
            "final_text": "",
            "warnings": [],
            "processing_time_ms": 0.0
        }

    # B. Load AI Provider credentials from database
    provider_keys = {}
    if ws_uuid:
        providers_res = await db.execute(
            select(models.AIProvider).where(models.AIProvider.workspace_id == ws_uuid)
        )
        providers_list = providers_res.scalars().all()
        for p in providers_list:
            try:
                provider_keys[p.provider_name.lower()] = decrypt_key(p.api_key_encrypted)
            except Exception:
                provider_keys[p.provider_name.lower()] = p.api_key_encrypted

    # Fallbacks if database is empty
    selected_prov = payload.provider.lower()
    if not provider_keys.get(selected_prov):
        provider_keys[selected_prov] = f"MOCK_{selected_prov.upper()}_KEY"

    gateway = ModelProviderGateway(provider_keys, [selected_prov])
    adapter = TextGenerationAdapter(gateway)

    # C. Call AI Provider
    # Prompt instructs the AI to preserve placeholder formats strictly
    prompt = (
        f"Translate the following Chinese text into natural Vietnamese. "
        f"Keep the placeholder tags (like [NAME_0], [PLACE_1]) intact and do not translate them:\n\n"
        f"{protected_text}"
    )
    
    try:
        res = adapter.generate(prompt)
        translated_text = res["text"]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Translation provider failed: {str(e)}"
        )

    # D. Post-process & Restore
    final_text, warnings = pipeline.restore(
        translated_text=translated_text,
        protection_map=protection_map
    )

    processing_time = round((time.time() - start_time) * 1000, 2)

    return {
        "original_text": payload.text,
        "translated_text": translated_text,
        "final_text": final_text,
        "warnings": warnings,
        "processing_time_ms": processing_time
    }
