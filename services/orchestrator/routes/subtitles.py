from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Response, Query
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


# ---------------------------------------------------------------------------
# POST /subtitles/parse  — Import & parse an SRT or VTT file
# ---------------------------------------------------------------------------
@router.post("/parse", status_code=status.HTTP_201_CREATED)
async def parse_and_save_subtitles(
    video_clip_id: str,
    language_code: str = "en-US",
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Import an SRT or VTT subtitle file, parse it into timed cue cards, and persist it."""
    result = await db.execute(select(models.VideoClip).where(models.VideoClip.id == video_clip_id))
    clip = result.scalars().first()
    if not clip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Video clip not found")

    raw_content = await file.read()
    content_str = raw_content.decode("utf-8")
    upload_result = upload_service.handle_upload(raw_content, file.filename)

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
        timestamps_json=parsed
    )
    db.add(new_subtitles)
    await db.commit()
    await db.refresh(new_subtitles)

    studio_logger.info(
        "Subtitles imported and parsed",
        extra={"extra_attrs": {"subtitle_id": str(new_subtitles.id), "cards_count": len(parsed)}}
    )
    return {
        "id": str(new_subtitles.id),
        "video_clip_id": str(new_subtitles.video_clip_id),
        "language_code": new_subtitles.language_code,
        "subtitle_cards_parsed": len(parsed),
        "storage_path": upload_result["saved_path"]
    }


# ---------------------------------------------------------------------------
# GET /subtitles/{id}/export  — Export as SRT / VTT / JSON
# ---------------------------------------------------------------------------
@router.get("/{id}/export", status_code=status.HTTP_200_OK)
async def export_subtitle_track(
    id: str,
    format: str = Query("srt", pattern="^(srt|vtt|json)$"),
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Export a subtitle track to SRT, WebVTT, or JSON format."""
    result = await db.execute(select(models.Subtitle).where(models.Subtitle.id == id))
    subtitle = result.scalars().first()
    if not subtitle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subtitle record not found")

    cards = subtitle.timestamps_json or []
    if format.lower() == "srt":
        compiled_text = subtitle_parser.compile_to_srt(cards)
        filename = f"subtitles_{id}.srt"
    elif format.lower() == "vtt":
        compiled_text = subtitle_parser.compile_to_vtt(cards)
        filename = f"subtitles_{id}.vtt"
    else:
        compiled_text = json.dumps(cards, indent=2)
        filename = f"subtitles_{id}.json"

    return Response(
        content=compiled_text,
        media_type="text/plain",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


# ---------------------------------------------------------------------------
# PUT /subtitles/{id}  — Bulk replace all cue cards (Pydantic-validated)
# ---------------------------------------------------------------------------
@router.put("/{id}", status_code=status.HTTP_200_OK)
async def update_subtitle_content(
    id: str,
    body: schemas.SubtitleUpdateRequest,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Replace all subtitle cue cards. Validates schema and monotonicity before saving."""
    result = await db.execute(select(models.Subtitle).where(models.Subtitle.id == id))
    subtitle = result.scalars().first()
    if not subtitle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subtitle not found")

    sorted_cards = sorted(body.cards, key=lambda c: c.start_time_ms)
    for card in sorted_cards:
        if card.start_time_ms >= card.end_time_ms:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid timestamps: start_time_ms ({card.start_time_ms}) must be less than end_time_ms ({card.end_time_ms})."
            )

    subtitle.timestamps_json = [c.model_dump() for c in sorted_cards]
    await db.commit()

    studio_logger.info(
        "Subtitle track bulk updated",
        extra={"extra_attrs": {"subtitle_id": id, "cards_count": len(sorted_cards)}}
    )
    return {"status": "success", "message": "Subtitle timestamps updated.", "cards_count": len(sorted_cards)}


# ---------------------------------------------------------------------------
# POST /subtitles/{id}/shift  — Batch shift all cue timings by N milliseconds
# ---------------------------------------------------------------------------
@router.post("/{id}/shift", status_code=status.HTTP_200_OK)
async def shift_subtitle_timings(
    id: str,
    body: schemas.SubtitleShiftRequest,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Apply a global millisecond offset to every cue. Rejects if any result would be < 0."""
    result = await db.execute(select(models.Subtitle).where(models.Subtitle.id == id))
    subtitle = result.scalars().first()
    if not subtitle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subtitle not found")

    cards = subtitle.timestamps_json or []
    shift = body.shift_ms

    for card in cards:
        if card["start_time_ms"] + shift < 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Shift of {shift}ms would produce a negative timestamp "
                    f"for cue starting at {card['start_time_ms']}ms."
                )
            )

    shifted = [
        {
            "start_time_ms": c["start_time_ms"] + shift,
            "end_time_ms": c["end_time_ms"] + shift,
            "text": c["text"]
        }
        for c in cards
    ]
    subtitle.timestamps_json = shifted
    await db.commit()

    studio_logger.info(
        "Subtitle timings shifted",
        extra={"extra_attrs": {"subtitle_id": id, "shift_ms": shift, "cards_count": len(shifted)}}
    )
    return {"status": "success", "shift_ms": shift, "cards_count": len(shifted)}


# ---------------------------------------------------------------------------
# PATCH /subtitles/{id}/card/{card_index}  — Update a single cue in-place
# ---------------------------------------------------------------------------
@router.patch("/{id}/card/{card_index}", status_code=status.HTTP_200_OK)
async def update_single_card(
    id: str,
    card_index: int,
    card: schemas.SubtitleCardSchema,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Update a single cue by index. Avoids full-list round-trip for single-cue autosave."""
    result = await db.execute(select(models.Subtitle).where(models.Subtitle.id == id))
    subtitle = result.scalars().first()
    if not subtitle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subtitle not found")

    cards = list(subtitle.timestamps_json or [])
    if card_index < 0 or card_index >= len(cards):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"card_index {card_index} out of range (track has {len(cards)} cues)."
        )
    if card.start_time_ms >= card.end_time_ms:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"start_time_ms ({card.start_time_ms}) must be less than end_time_ms ({card.end_time_ms})."
        )

    cards[card_index] = card.model_dump()
    subtitle.timestamps_json = cards
    await db.commit()

    studio_logger.info(
        "Single subtitle cue updated",
        extra={"extra_attrs": {"subtitle_id": id, "card_index": card_index}}
    )
    return {"status": "success", "card_index": card_index, "updated_card": card.model_dump()}


# ---------------------------------------------------------------------------
# DELETE /subtitles/{id}  — Delete a subtitle track
# ---------------------------------------------------------------------------
@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_subtitle_track(
    id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Permanently delete a subtitle track and all its cue data."""
    result = await db.execute(select(models.Subtitle).where(models.Subtitle.id == id))
    subtitle = result.scalars().first()
    if not subtitle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subtitle record not found")
    await db.delete(subtitle)
    await db.commit()
    return None
