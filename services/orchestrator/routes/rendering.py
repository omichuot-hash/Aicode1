from typing import List, Dict
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models, ffmpeg_pipeline
from services.orchestrator.routes.auth import get_current_user
import uuid

router = APIRouter(tags=["Render Engine & Video Editor"])

# Mock rendering jobs directory cache
render_jobs: Dict[str, Dict] = {}

@router.post("/scenes/{scene_id}/render", response_model=schemas.RenderJobResponse, status_code=status.HTTP_202_ACCEPTED)
async def trigger_scene_rendering(
    scene_id: str,
    payload: schemas.RenderRequest,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify scene exists
    result = await db.execute(select(models.Scene).where(models.Scene.id == scene_id))
    scene = result.scalars().first()
    if not scene:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Scene not found"
        )
        
    job_id = f"render_job_{uuid.uuid4().hex[:12]}"
    
    # Store mockup job details
    render_jobs[job_id] = {
        "job_id": job_id,
        "status": "processing",
        "progress": 10.0,
        "estimated_time_seconds": 45.0,
        "output_url": None,
        "render_logs": [
            "Initializing Render Engine Enterprise GPU pipeline...",
            f"Hardware encoding set to: {payload.hardware_encoding or 'nvenc'}",
            f"Format profile preset configured: {payload.profile or 'youtube'} ({payload.format or 'mp4'})",
            "Parallel rendering queues scheduled.",
            "Incremental frame cache verified."
        ]
    }
    
    return render_jobs[job_id]

@router.get("/jobs/{job_id}", response_model=schemas.RenderJobResponse)
async def get_rendering_job_status(
    job_id: str,
    current_user: models.User = Depends(get_current_user)
):
    if job_id not in render_jobs:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Rendering job not found"
        )
        
    job = render_jobs[job_id]
    
    # Simulate progression step-ups
    if job["status"] == "processing":
        job["progress"] += 30.0
        if job["progress"] >= 100.0:
            job["progress"] = 100.0
            job["status"] = "completed"
            job["estimated_time_seconds"] = 0.0
            job["output_url"] = f"/storage/renders/{job_id}_completed.mp4"
            job["render_logs"].append("Compilation completed. MP4 stream closed. Cache flushed.")
        else:
            job["render_logs"].append(f"GPU Encoding block: {int(job['progress'])}% completed.")
            
    return job

@router.get("/renders/queue", response_model=List[schemas.RenderJobResponse])
async def list_active_rendering_queue(
    current_user: models.User = Depends(get_current_user)
):
    """Retrieve all active background rendering tasks in the Queue Manager."""
    return list(render_jobs.values())

@router.post("/renders/stress-test")
async def trigger_rendering_stress_test(
    current_user: models.User = Depends(get_current_user)
):
    """Stress tests executor: triggers 10 parallel rendering tasks in the queue registry."""
    stress_job_ids = []
    for i in range(10):
        jid = f"stress_job_{i}_{uuid.uuid4().hex[:6]}"
        render_jobs[jid] = {
            "job_id": jid,
            "status": "processing",
            "progress": 5.0,
            "estimated_time_seconds": 15.0,
            "output_url": None,
            "render_logs": [
                f"Stress test thread {i} initialized.",
                "Background rendering thread running."
            ]
        }
        stress_job_ids.append(jid)
    return {
        "status": "stress_test_running",
        "triggered_jobs_count": len(stress_job_ids),
        "job_ids": stress_job_ids
    }

@router.post("/scenes/{scene_id}/lip-sync", status_code=status.HTTP_202_ACCEPTED)
async def trigger_character_lip_sync(
    scene_id: str,
    payload: schemas.LipSyncRequest,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify dialogue audio exists
    audio_result = await db.execute(select(models.AudioTrack).where(models.AudioTrack.id == payload.audio_track_id))
    audio = audio_result.scalars().first()
    if not audio:
        raise HTTPException(status_code=404, detail="Dialogue audio track not found")
        
    # Verify video clip target exists
    video_result = await db.execute(select(models.VideoClip).where(models.VideoClip.id == payload.video_clip_id))
    video = video_result.scalars().first()
    if not video:
        raise HTTPException(status_code=404, detail="Video clip target not found")
        
    # Simulate Lip Sync synthesis
    return {
        "status": "lip_sync_queued",
        "job_id": f"lip_job_{uuid.uuid4().hex[:12]}",
        "message": "Lip-sync alignment enqueued."
    }

@router.get("/projects/{project_id}/assets", status_code=status.HTTP_200_OK)
async def list_project_asset_library(
    project_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify project
    proj_result = await db.execute(select(models.Project).where(models.Project.id == project_id))
    project = proj_result.scalars().first()
    if not project:
        raise HTTPException(status_code=404, detail="Project coordinates missing")
        
    # Query all video clips in project scenes
    scenes_result = await db.execute(select(models.Scene.id).where(models.Scene.project_id == project_id))
    scene_ids = [row[0] for row in scenes_result.all()]
    
    videos = []
    audios = []
    
    if scene_ids:
        vid_result = await db.execute(select(models.VideoClip).where(models.VideoClip.scene_id.in_(scene_ids)))
        videos = vid_result.scalars().all()
        
        aud_result = await db.execute(select(models.AudioTrack).where(models.AudioTrack.scene_id.in_(scene_ids)))
        audios = aud_result.scalars().all()
        
    # Returns formatted library assets catalogs
    return {
        "videos": [
            {"id": str(v.id), "url": v.file_url or "", "prompt": v.prompt, "duration": v.duration_seconds}
            for v in videos
        ],
        "audios": [
            {"id": str(a.id), "url": a.file_url or "", "transcript": a.transcript or "", "duration": a.duration_seconds}
            for a in audios
        ]
    }
