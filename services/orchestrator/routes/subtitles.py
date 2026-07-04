from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models, subtitle_parser
from services.orchestrator.routes.auth import get_current_user
import json

router = APIRouter(prefix="/subtitles", tags=["Subtitle Studio"])

@router.post("/parse", status_code=status.HTTP_201_CREATED)
async def parse_and_save_subtitles(
    video_clip_id: str,
    language_code: str = "en-US",
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify video clip existence
    result = await db.execute(select(models.VideoClip).where(models.VideoClip.id == video_clip_id))
    clip = result.scalars().first()
    if not clip:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Video clip not found"
        )
        
    content = (await file.read()).decode("utf-8")
    
    if file.filename.endswith(".srt"):
        parsed = subtitle_parser.parse_srt(content)
    elif file.filename.endswith(".vtt"):
        parsed = subtitle_parser.parse_vtt(content)
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported format. Only .srt and .vtt are allowed."
        )
        
    new_subtitles = models.Subtitle(
        video_clip_id=video_clip_id,
        language_code=language_code,
        srt_content=content,
        vtt_content=content,
        timestamps_json=parsed # Save parsed timeline list
    )
    db.add(new_subtitles)
    await db.commit()
    await db.refresh(new_subtitles)
    return {
        "id": str(new_subtitles.id),
        "video_clip_id": str(new_subtitles.video_clip_id),
        "language_code": new_subtitles.language_code,
        "subtitle_cards_parsed": len(parsed)
    }

@router.put("/{id}", status_code=status.HTTP_200_OK)
async def update_subtitle_content(
    id: str,
    timestamps_json: list,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(models.Subtitle).where(models.Subtitle.id == id))
    subtitle = result.scalars().first()
    if not subtitle:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subtitle not found"
        )
        
    # In production, check workspace memberships permissions.
    subtitle.timestamps_json = timestamps_json
    await db.commit()
    return {"status": "success", "message": "Subtitle timestamps updated."}

@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_subtitle_track(
    id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(models.Subtitle).where(models.Subtitle.id == id))
    subtitle = result.scalars().first()
    if not subtitle:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subtitle record not found"
        )
    await db.delete(subtitle)
    await db.commit()
    return None
