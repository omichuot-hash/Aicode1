from typing import List, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models, audio_processor
from services.orchestrator.routes.auth import get_current_user
import uuid

router = APIRouter(tags=["Voice Studio & TTS"])

@router.get("/voices", response_model=List[Dict])
async def list_system_voices(
    current_user: models.User = Depends(get_current_user)
):
    # Mock system voices library catalog presets across multiple providers
    return [
        {"voice_profile_id": "sys_aurora", "name": "Aurora Cinematic (ElevenLabs)", "gender": "Female", "tags": ["calm", "narrator"], "provider": "elevenlabs"},
        {"voice_profile_id": "sys_boreas", "name": "Boreas Deep (Fish Speech)", "gender": "Male", "tags": ["gravelly", "dramatic"], "provider": "fish_speech"},
        {"voice_profile_id": "sys_zephyr", "name": "Zephyr Action (XTTS)", "gender": "Male", "tags": ["energetic", "heroic"], "provider": "xtts"},
        {"voice_profile_id": "sys_cosy", "name": "Cosy Voice Whisper", "gender": "Female", "tags": ["whispering", "soft"], "provider": "cosy_voice"},
        {"voice_profile_id": "sys_open", "name": "OpenVoice Talk", "gender": "Male", "tags": ["narrative"], "provider": "open_voice"}
    ]

from pydantic import BaseModel

class BatchVoiceItem(BaseModel):
    character_id: str
    text: str
    pitch: Optional[float] = 1.0
    speed: Optional[float] = 1.0
    emotion: Optional[str] = "neutral"
    pause_ms: Optional[int] = 0
    provider: Optional[str] = "elevenlabs"

class BatchVoiceRequest(BaseModel):
    scene_id: str
    items: List[BatchVoiceItem]

@router.post("/tts/batch-generate", status_code=status.HTTP_201_CREATED)
async def batch_generate_speech(
    payload: BatchVoiceRequest,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Voice Studio Batch generator: processes multiple audio cue lines in parallel."""
    generated_tracks = []
    
    for idx, item in enumerate(payload.items):
        mock_id = uuid.uuid4()
        mock_url = f"https://storage.googleapis.com/filmai-assets/voice_{idx}_{mock_id.hex[:6]}.wav"
        
        # Instantiate AudioTrack
        track = models.AudioTrack(
            scene_id=payload.scene_id,
            character_id=item.character_id,
            track_type="dialogue",
            file_url=mock_url,
            duration_seconds=3.5, # mock duration
            transcript=item.text,
            status="completed"
        )
        db.add(track)
        generated_tracks.append({
            "track_id": str(mock_id),
            "file_url": mock_url,
            "text": item.text
        })
        
    await db.commit()
    return {
        "status": "success",
        "processed_count": len(payload.items),
        "tracks": generated_tracks
    }

@router.post("/characters/{id}/voice-sample", status_code=status.HTTP_201_CREATED)
async def upload_voice_clone_sample(
    id: str,
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify character exists
    result = await db.execute(select(models.Character).where(models.Character.id == id))
    character = result.scalars().first()
    if not character:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Character not found"
        )
        
    # Check project workspace membership
    project_result = await db.execute(select(models.Project).where(models.Project.id == character.project_id))
    project = project_result.scalars().first()
    if not project:
         raise HTTPException(status_code=404, detail="Project not found")
         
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
            detail="Forbidden: Insufficient privileges to train clone prints"
        )
        
    # Secure: Mock training file upload parameters
    file_bytes = await file.read()
    
    # Save a reference as custom voice profile ID
    character.voice_profile_id = f"custom_clone_{character.id}"
    await db.commit()
    
    return {
        "status": "upload_completed",
        "voice_profile_id": character.voice_profile_id,
        "sample_size_bytes": len(file_bytes)
    }

@router.post("/characters/{id}/clone/verify", status_code=status.HTTP_200_OK)
async def verify_biometric_voice_consent(
    id: str,
    consent_file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Security Rule: Verify dynamic consent recording
    # (Mock verification check by comparing voice frequencies)
    consent_audio = await consent_file.read()
    if len(consent_audio) < 1024:
         raise HTTPException(
             status_code=status.HTTP_400_BAD_REQUEST,
             detail="Consent audio recording too short. Please read full phrase."
         )
         
    return {
        "status": "verified",
        "consent_matched": True,
        "biometric_hash": "bio_v01_5a2b1c"
    }

@router.post("/tts/generate", response_model=schemas.TTSResponse, status_code=status.HTTP_202_ACCEPTED)
async def generate_speech_synthesis(
    scene_id: str,
    character_id: str,
    payload: schemas.TTSRequest,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify scene and character context
    scene_result = await db.execute(select(models.Scene).where(models.Scene.id == scene_id))
    scene = scene_result.scalars().first()
    if not scene:
        raise HTTPException(status_code=404, detail="Scene not found")
        
    char_result = await db.execute(select(models.Character).where(models.Character.id == character_id))
    character = char_result.scalars().first()
    if not character:
        raise HTTPException(status_code=404, detail="Character not found")
        
    speed = payload.voice_settings.speed if payload.voice_settings else 1.0
    synth = audio_processor.generate_mock_tts_wav(payload.text, speed=speed)
    
    # Save the synthetic track into AudioTrack model database record
    new_track = models.AudioTrack(
        scene_id=scene_id,
        character_id=character_id,
        track_type="dialogue",
        file_url=synth["file_url"],
        duration_seconds=synth["duration_seconds"],
        transcript=payload.text,
        status="completed"
    )
    db.add(new_track)
    await db.commit()
    await db.refresh(new_track)
    
    return {
        "audio_track_id": str(new_track.id),
        "file_url": new_track.file_url,
        "duration_seconds": new_track.duration_seconds
    }
