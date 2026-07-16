from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List, Dict, Any
import uuid
import asyncio

from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.chinese_vietnamese.orchestrator import TranslationOrchestrator

router = APIRouter(prefix="", tags=["Translation Core Orchestration"])

# ─────────────────────────────────────────────────────────────────
# 1. TRANSLATION JOBS CRUD & ACTIONS
# ─────────────────────────────────────────────────────────────────

@router.post("/translation-jobs", response_model=schemas.TranslationJobResponse, status_code=status.HTTP_201_CREATED)
@router.post("/translation/jobs", response_model=schemas.TranslationJobResponse, status_code=status.HTTP_201_CREATED)
async def create_translation_job(
    payload: schemas.TranslationJobCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Initializes a new translation job for a given subtitle track."""
    ws_uuid = uuid.UUID(payload.workspace_id)
    sub_uuid = uuid.UUID(payload.subtitle_id)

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

    # Check subtitle track existence
    sub_res = await db.execute(
        select(models.Subtitle).where(models.Subtitle.id == sub_uuid)
    )
    subtitle = sub_res.scalars().first()
    if not subtitle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subtitle track not found.")

    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    new_job = models.TranslationJob(
        id=uuid.uuid4(),
        track_id=sub_uuid,
        status="pending",
        progress=0.0,
        created_at=now,
        updated_at=now
    )
    db.add(new_job)
    await db.commit()
    return new_job


@router.get("/translation-jobs", response_model=List[schemas.TranslationJobResponse])
async def list_translation_jobs(
    workspace_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieves list of all past translation jobs in the workspace."""
    ws_uuid = uuid.UUID(workspace_id)
    member_res = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == ws_uuid,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    if not member_res.scalars().first():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    res = await db.execute(
        select(models.TranslationJob)
        .join(models.Subtitle, models.TranslationJob.track_id == models.Subtitle.id)
        .join(models.VideoClip, models.Subtitle.video_clip_id == models.VideoClip.id)
        .join(models.Scene, models.VideoClip.scene_id == models.Scene.id)
        .join(models.Project, models.Scene.project_id == models.Project.id)
        .where(models.Project.workspace_id == ws_uuid)
    )
    return res.scalars().all()


@router.get("/translation-jobs/{job_id}", response_model=schemas.TranslationJobResponse)
@router.get("/translation/jobs/{job_id}", response_model=schemas.TranslationJobResponse)
async def get_translation_job(
    job_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieves the current progress and status of a translation job."""
    job_uuid = uuid.UUID(job_id)
    job_res = await db.execute(
        select(models.TranslationJob).where(models.TranslationJob.id == job_uuid)
    )
    job = job_res.scalars().first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Translation job not found.")
    return job


@router.post("/translation-jobs/{job_id}/start", status_code=status.HTTP_200_OK)
@router.post("/translation/jobs/{job_id}/start", status_code=status.HTTP_200_OK)
async def start_translation_job(
    job_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Triggers the asynchronous execution of the translation job.
    Iterates through all subtitle segments and translates them using the orchestrator.
    """
    job_uuid = uuid.UUID(job_id)
    job_res = await db.execute(
        select(models.TranslationJob).where(models.TranslationJob.id == job_uuid)
    )
    job = job_res.scalars().first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")

    if job.status == "running":
        return {"status": "already_running", "progress": job.progress}

    job.status = "running"
    await db.commit()

    # Trigger async processing task
    async def process_translation():
        # Get DB Session inside async task safely
        from services.orchestrator.database import AsyncSessionLocal
        from services.orchestrator.subtitle_parser import compile_to_srt, compile_to_vtt
        async with AsyncSessionLocal() as session:
            try:
                # 1. Fetch sub track content
                sub_res = await session.execute(
                    select(models.Subtitle).where(models.Subtitle.id == job.track_id)
                )
                subtitle = sub_res.scalars().first()
                if not subtitle or not subtitle.timestamps_json:
                    job.status = "failed"
                    await session.commit()
                    return

                # Parse cues from timestamps_json
                cues = list(subtitle.timestamps_json)
                total = len(cues)
                if total == 0:
                    active_job = await session.get(models.TranslationJob, job_uuid)
                    if active_job:
                        active_job.status = "completed"
                        active_job.progress = 100.0
                    await session.commit()
                    return

                # Get workspace from subtitle clip
                clip_res = await session.execute(
                    select(models.VideoClip).where(models.VideoClip.id == subtitle.video_clip_id)
                )
                clip = clip_res.scalars().first()
                scene_res = await session.execute(
                    select(models.Scene).where(models.Scene.id == clip.scene_id)
                )
                scene = scene_res.scalars().first()
                proj_res = await session.execute(
                    select(models.Project).where(models.Project.id == scene.project_id)
                )
                project = proj_res.scalars().first()

                orchestrator = TranslationOrchestrator(session)
                
                # Fetch custom glossary
                custom_glossary = {}
                try:
                    glossary_res = await session.execute(
                        select(models.GlossaryEntry)
                        .join(models.Glossary, models.GlossaryEntry.glossary_id == models.Glossary.id)
                        .where(models.Glossary.workspace_id == project.workspace_id)
                    )
                    entries = glossary_res.scalars().all()
                    for e in entries:
                        custom_glossary[e.source_text] = (e.target_text, e.priority)
                except Exception:
                    pass

                for idx, cue in enumerate(cues):
                    # Call translation pipeline with orchestrator
                    res = await orchestrator.translate_cue(
                        text=cue.get("text", ""),
                        workspace_id=project.workspace_id,
                        custom_glossary=custom_glossary
                    )
                    cue["translated_text"] = res["final_text"]
                    cue["status"] = "translated"
                    cue["confidence"] = res.get("confidence", 0.92)

                    # Update progress
                    pct = round(((idx + 1) / total) * 100.0, 2)
                    
                    # Refresh job instance inside active session
                    active_job = await session.get(models.TranslationJob, job_uuid)
                    if active_job:
                        active_job.progress = pct
                        await session.commit()

                # Merge translated output and save
                active_job = await session.get(models.TranslationJob, job_uuid)
                if active_job:
                    active_job.status = "completed"
                
                # Save translated subtitles back
                active_sub = await session.get(models.Subtitle, job.track_id)
                if active_sub:
                    active_sub.timestamps_json = cues
                    srt_cards = []
                    vtt_cards = []
                    for c in cues:
                        card_dict = {
                            "sequence": c.get("sequence"),
                            "start_time_ms": c["start_time_ms"],
                            "end_time_ms": c["end_time_ms"],
                            "text": c.get("translated_text") or c.get("text", "")
                        }
                        srt_cards.append(card_dict)
                        vtt_cards.append(card_dict)
                    active_sub.srt_content = compile_to_srt(srt_cards)
                    active_sub.vtt_content = compile_to_vtt(vtt_cards)
                await session.commit()

            except Exception as e:
                # Failure tracking
                active_job = await session.get(models.TranslationJob, job_uuid)
                if active_job:
                    active_job.status = "failed"
                    await session.commit()

    asyncio.create_task(process_translation())
    return {"status": "started", "job_id": job_id}


@router.post("/translation-jobs/{job_id}/retry", status_code=status.HTTP_200_OK)
@router.post("/translation/jobs/{job_id}/retry", status_code=status.HTTP_200_OK)
async def retry_translation_job(
    job_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retries a failed job from the beginning."""
    job_uuid = uuid.UUID(job_id)
    job_res = await db.execute(
        select(models.TranslationJob).where(models.TranslationJob.id == job_uuid)
    )
    job = job_res.scalars().first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")

    job.status = "pending"
    job.progress = 0.0
    await db.commit()

    # Re-trigger
    return await start_translation_job(job_id, current_user, db)


@router.post("/translation-jobs/{job_id}/cancel", status_code=status.HTTP_200_OK)
@router.post("/translation/jobs/{job_id}/cancel", status_code=status.HTTP_200_OK)
async def cancel_translation_job(
    job_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Cancels a currently running job."""
    job_uuid = uuid.UUID(job_id)
    job_res = await db.execute(
        select(models.TranslationJob).where(models.TranslationJob.id == job_uuid)
    )
    job = job_res.scalars().first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")

    job.status = "cancelled"
    await db.commit()
    return {"status": "cancelled", "job_id": job_id}


@router.get("/translation-jobs/providers", response_model=List[schemas.ProviderHealthResponse])
@router.get("/translation/providers", response_model=List[schemas.ProviderHealthResponse])
async def list_translation_providers(
    current_user: models.User = Depends(get_current_user)
):
    """Returns static health check state of all AI adapters."""
    return [
        {"provider": "gemini", "is_active": True, "status": "healthy"},
        {"provider": "openai", "is_active": True, "status": "healthy"},
        {"provider": "openrouter", "is_active": True, "status": "healthy"},
        {"provider": "deepseek", "is_active": True, "status": "healthy"}
    ]
