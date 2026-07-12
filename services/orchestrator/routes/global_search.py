from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List
import uuid

from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user

router = APIRouter(prefix="/search", tags=["Global Search"])

@router.get("", response_model=schemas.GlobalSearchResponse)
async def global_search(
    workspace_id: str,
    q: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Executes cross-entity keyword matching in the workspace scope:
    Searches projects, subtitles, screenplays, and glossary terms.
    """
    if not q or len(q.strip()) < 2:
        return {"query": q, "results": []}

    ws_uuid = uuid.UUID(workspace_id)
    search_pattern = f"%{q}%"
    results = []

    # 1. Search Projects
    proj_res = await db.execute(
        select(models.Project)
        .where(
            models.Project.workspace_id == ws_uuid,
            (models.Project.name.like(search_pattern)) | 
            (models.Project.description.like(search_pattern))
        )
    )
    for p in proj_res.scalars().all():
        results.append({
            "type": "project",
            "id": str(p.id),
            "title": p.name,
            "context": p.description[:100] if p.description else None
        })

    # 2. Search Subtitles (Check srt_content or file name references)
    # Joining with video clip and project to verify workspace boundary
    sub_res = await db.execute(
        select(models.Subtitle)
        .join(models.VideoClip, models.Subtitle.video_clip_id == models.VideoClip.id)
        .join(models.Scene, models.VideoClip.scene_id == models.Scene.id)
        .join(models.Project, models.Scene.project_id == models.Project.id)
        .where(
            models.Project.workspace_id == ws_uuid,
            (models.Subtitle.srt_content.like(search_pattern))
        )
    )
    for s in sub_res.scalars().all():
        # Truncate preview snippet around matching text
        preview = ""
        if s.srt_content:
            idx = s.srt_content.lower().find(q.lower())
            start = max(0, idx - 40)
            end = min(len(s.srt_content), idx + 60)
            preview = s.srt_content[start:end].replace("\n", " ")

        results.append({
            "type": "subtitle",
            "id": str(s.id),
            "title": f"Subtitle Track for Clip {s.video_clip_id}",
            "context": f"...{preview}..."
        })

    # 3. Search Glossary Entries
    glossary_res = await db.execute(
        select(models.GlossaryEntry)
        .join(models.Glossary, models.GlossaryEntry.glossary_id == models.Glossary.id)
        .where(
            models.Glossary.workspace_id == ws_uuid,
            (models.GlossaryEntry.source_text.like(search_pattern)) |
            (models.GlossaryEntry.target_text.like(search_pattern))
        )
    )
    for g in glossary_res.scalars().all():
        results.append({
            "type": "glossary",
            "id": str(g.id),
            "title": f"{g.source_text} -> {g.target_text}",
            "context": g.category
        })

    return {
        "query": q,
        "results": results
    }
