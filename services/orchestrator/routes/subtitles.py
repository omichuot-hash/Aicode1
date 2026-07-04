from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models, subtitle_parser
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.infrastructure.storage import UploadService
from services.orchestrator.infrastructure.logging_engine import studio_logger
import json

router = APIRouter(prefix="/subtitles", tags=["Subtitle Studio"])

upload_service = UploadService()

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
        
    # Read file data
    raw_content = await file.read()
    content_str = raw_content.decode("utf-8")
    
    # Store file using Sprint 1.5 upload infrastructure
    upload_result = upload_service.handle_upload(raw_content, file.filename)
    
    # Select parser
    if file.filename.endswith(".srt"):
        parsed = subtitle_parser.parse_srt(content_str)
    elif file.filename.endswith(".vtt"):
        parsed = subtitle_parser.parse_vtt(content_str)
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported format. Only .srt and .vtt are allowed."
        )
        
    new_subtitles = models.Subtitle(
        video_clip_id=video_clip_id,
        language_code=language_code,
        srt_content=content_str,
        vtt_content=content_str,
        timestamps_json=parsed # Save parsed de-overlapped timeline list
    )
    db.add(new_subtitles)
    await db.commit()
    await db.refresh(new_subtitles)
    
    studio_logger.info(
        "Subtitles successfully imported and parsed",
        extra={"extra_attrs": {"subtitle_id": str(new_subtitles.id), "cards_count": len(parsed)}}
    )
    
    return {
        "id": str(new_subtitles.id),
        "video_clip_id": str(new_subtitles.video_clip_id),
        "language_code": new_subtitles.language_code,
        "subtitle_cards_parsed": len(parsed),
        "storage_path": upload_result["saved_path"]
    }

@router.get("/{id}/export", status_code=status.HTTP_200_OK)
async def export_subtitle_track(
    id: str,
    format: str = "srt",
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
        
    cards = subtitle.timestamps_json or []
    
    if format.lower() == "srt":
        compiled_text = subtitle_parser.compile_to_srt(cards)
        filename = f"subtitles_{id}.srt"
    elif format.lower() == "vtt":
        compiled_text = subtitle_parser.compile_to_vtt(cards)
        filename = f"subtitles_{id}.vtt"
    elif format.lower() == "json":
        compiled_text = json.dumps(cards, indent=2)
        filename = f"subtitles_{id}.json"
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported export format. Choose srt, vtt, or json."
        )
        
    return Response(
        content=compiled_text,
        media_type="text/plain",
        headers={
            "Content-Disposition": f"attachment; filename={filename}"
        }
    )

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
        
    # Sort and assert monotonicity before saving
    sorted_cards = sorted(timestamps_json, key=lambda x: x["start_time_ms"])
    for card in sorted_cards:
        if card["start_time_ms"] > card["end_time_ms"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid timestamps: start_time_ms cannot exceed end_time_ms."
            )
            
    subtitle.timestamps_json = sorted_cards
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
