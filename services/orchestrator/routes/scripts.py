from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models
from services.orchestrator.routes.auth import get_current_user
import uuid

router = APIRouter(tags=["AI Screenplay Studio"])

# ---------------------------------------------------------------------------
# GET /projects/{id}/screenplay — Fetch active screenplay or create new draft
# ---------------------------------------------------------------------------
@router.get("/projects/{project_id}/screenplay", response_model=schemas.ScreenplayResponse, status_code=status.HTTP_200_OK)
async def get_project_screenplay(
    project_id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieve the screenplay draft for a project. Auto-initializes an empty draft if none exists."""
    # Verify project exists
    result = await db.execute(select(models.Project).where(models.Project.id == project_id))
    project = result.scalars().first()
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )

    # Check membership in parent workspace
    membership_result = await db.execute(
        select(models.WorkspaceMember)
        .where(
            models.WorkspaceMember.workspace_id == project.workspace_id,
            models.WorkspaceMember.user_id == current_user.id
        )
    )
    membership = membership_result.scalars().first()
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Not a member of the project workspace"
        )

    # Fetch existing screenplay
    screenplay_result = await db.execute(select(models.Screenplay).where(models.Screenplay.project_id == project.id))
    screenplay = screenplay_result.scalars().first()
    
    if not screenplay:
        # Auto-create empty screenplay draft
        initial_fountain = (
            "Title: UNTITLED SCENE\n"
            "Author: Writer\n\n"
            "INT. CONTROL ROOM - DAY\n\n"
            "ZEPHYR sits at the console, tapping keys."
        )
        screenplay = models.Screenplay(
            project_id=project.id,
            fountain_content=initial_fountain,
            version=1
        )
        db.add(screenplay)
        await db.commit()
        await db.refresh(screenplay)

        # Save initial version record
        init_version = models.ScreenplayVersion(
            screenplay_id=screenplay.id,
            fountain_content=initial_fountain,
            version=1,
            description="Initial Draft"
        )
        db.add(init_version)
        await db.commit()

    return screenplay


# ---------------------------------------------------------------------------
# POST /screenplays/{id}/save — Commit screenplay draft and revision logs
# ---------------------------------------------------------------------------
@router.post("/screenplays/{id}/save", response_model=schemas.ScreenplayResponse, status_code=status.HTTP_200_OK)
async def save_screenplay_draft(
    id: str,
    payload: schemas.ScreenplaySavePayload,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Update Fountain text content and save an incremental commit log version."""
    result = await db.execute(select(models.Screenplay).where(models.Screenplay.id == id))
    screenplay = result.scalars().first()
    if not screenplay:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Screenplay record not found"
        )

    # Check project workspace membership
    proj_result = await db.execute(select(models.Project).where(models.Project.id == screenplay.project_id))
    project = proj_result.scalars().first()
    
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
            detail="Forbidden: Insufficient privileges to modify screenplay drafts"
        )

    # Save update
    new_version = screenplay.version + 1
    screenplay.fountain_content = payload.fountain_content
    screenplay.version = new_version
    await db.commit()
    await db.refresh(screenplay)

    # Write revision log
    desc = payload.version_description or "Manual Save"
    revision_log = models.ScreenplayVersion(
        screenplay_id=screenplay.id,
        fountain_content=payload.fountain_content,
        version=new_version,
        description=desc
    )
    db.add(revision_log)
    await db.commit()

    return screenplay


# ---------------------------------------------------------------------------
# GET /screenplays/{id}/versions — Query all saved revision logs
# ---------------------------------------------------------------------------
@router.get("/screenplays/{id}/versions", response_model=List[schemas.ScreenplayVersionResponse])
async def list_screenplay_versions(
    id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieve history of saved screenplay revisions."""
    result = await db.execute(select(models.Screenplay).where(models.Screenplay.id == id))
    screenplay = result.scalars().first()
    if not screenplay:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Screenplay record not found"
        )

    # Retrieve all versions sorted descending
    versions_result = await db.execute(
        select(models.ScreenplayVersion)
        .where(models.ScreenplayVersion.screenplay_id == id)
        .order_by(models.ScreenplayVersion.version.desc())
    )
    return versions_result.scalars().all()


# ---------------------------------------------------------------------------
# POST /screenplays/{id}/ai-action — AI Rewrite assistance
# ---------------------------------------------------------------------------
@router.post("/screenplays/{id}/ai-action", status_code=status.HTTP_200_OK)
async def trigger_screenplay_ai_rewrite(
    id: str,
    payload: schemas.AIActionPayload,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Incorporate AI rewrite recommendations for selected text blocks."""
    # Verify screenplay exists
    screenplay_check = await db.execute(select(models.Screenplay).where(models.Screenplay.id == id))
    if not screenplay_check.scalars().first():
         raise HTTPException(
             status_code=status.HTTP_404_NOT_FOUND,
             detail="Screenplay record not found"
         )

    target = payload.target_text.strip()
    action = payload.action
    tone = payload.tone_profile or "dramatic"

    if action == "rewrite":
        suggested = f"Suggested rewrite for tone [{tone}]: Striding quickly, Zephyr entered the control station."
    elif action == "expand":
        suggested = f"{target} Sparks cascaded from the console interfaces, painting their faces in harsh flashing hues."
    elif action == "shorten":
        suggested = "Zephyr entered."
    elif action == "tone_adjustment":
        suggested = f"Whispering in a high-pitch tone, '{target}'"
    else:
        suggested = target

    return {
        "original_text": target,
        "suggested_text": suggested
    }


# ---------------------------------------------------------------------------
# POST /screenplays/{id}/comments — Add line comment feedback
# ---------------------------------------------------------------------------
@router.post("/screenplays/{id}/comments", response_model=schemas.ScreenplayCommentResponse, status_code=status.HTTP_201_CREATED)
async def add_screenplay_comment(
    id: str,
    payload: schemas.ScreenplayCommentCreate,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Add a review comment anchored to a line index in the editor."""
    result = await db.execute(select(models.Screenplay).where(models.Screenplay.id == id))
    screenplay = result.scalars().first()
    if not screenplay:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Screenplay record not found"
        )

    comment = models.ScreenplayComment(
        screenplay_id=screenplay.id,
        user_id=current_user.id,
        line_number=payload.line_number,
        comment_text=payload.comment_text
    )
    db.add(comment)
    await db.commit()
    await db.refresh(comment)
    return comment


# ---------------------------------------------------------------------------
# GET /screenplays/{id}/comments — Fetch line comment review log
# ---------------------------------------------------------------------------
@router.get("/screenplays/{id}/comments", response_model=List[schemas.ScreenplayCommentResponse])
async def list_screenplay_comments(
    id: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieve all comments posted on the screenplay."""
    result = await db.execute(select(models.Screenplay).where(models.Screenplay.id == id))
    if not result.scalars().first():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Screenplay record not found"
        )

    comments_result = await db.execute(
        select(models.ScreenplayComment)
        .where(models.ScreenplayComment.screenplay_id == id)
        .order_by(models.ScreenplayComment.line_number.asc())
    )
    return comments_result.scalars().all()
