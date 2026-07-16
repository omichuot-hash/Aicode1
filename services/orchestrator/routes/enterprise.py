from typing import List, Dict
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator import schemas, models, ai_agent, model_provider
from services.orchestrator.routes.auth import get_current_user
import uuid

router = APIRouter(tags=["Enterprise Platform Engines"])

# Mock plugin registry cache
installed_plugins: Dict[str, str] = {"sys_core": "1.0.0"}

# Mock admin config variables
admin_configs: Dict[str, float] = {
    "rate_limit_per_min": 60.0,
    "max_video_length_seconds": 120.0
}

# 1. AI Agent Screenplay Parser
@router.post("/projects/{project_id}/script/parse", status_code=status.HTTP_200_OK)
async def auto_parse_screenplay_script(
    project_id: str,
    raw_script_text: str,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify project
    proj_result = await db.execute(select(models.Project).where(models.Project.id == project_id))
    project = proj_result.scalars().first()
    if not project:
         raise HTTPException(status_code=404, detail="Project not found")
         
    # Parse script utilizing AI Agent parser
    parsed_scenes = ai_agent.parse_screenplay_script(raw_script_text)
    
    # Write parsed scenes and characters directly into the database
    for i, p_scene in enumerate(parsed_scenes):
        scene_number = i + 1
        new_scene = models.Scene(
            project_id=project_id,
            scene_number=scene_number,
            title=p_scene["title"],
            setting=p_scene["setting"],
            location=p_scene["location"],
            time_of_day=p_scene["time_of_day"]
        )
        db.add(new_scene)
        await db.flush() # Populate new_scene.id
        
        # Save screenplay text lines inside Script DB records
        new_script = models.Script(
            scene_id=new_scene.id,
            raw_text=raw_script_text,
            parsed_json=p_scene["dialogue_cards"]
        )
        db.add(new_script)
        
        # Save character records
        for char_name in p_scene["characters"]:
            new_char = models.Character(
                project_id=project_id,
                name=char_name,
                gender="neutral",
                voice_profile_id="sys_aurora"
            )
            db.add(new_char)
            
    await db.commit()
    
    return {
        "status": "success",
        "scenes_created_count": len(parsed_scenes),
        "scenes_detected": [s["title"] for s in parsed_scenes]
    }

# 2. Workflow DAG Engine
@router.post("/workflows", status_code=status.HTTP_201_CREATED)
async def create_dag_workflow(
    payload: schemas.WorkflowCreate,
    current_user: models.User = Depends(get_current_user)
):
    # Verify steps (Mock DAG check execution)
    return {
        "workflow_id": f"flow_{uuid.uuid4().hex[:12]}",
        "name": payload.name,
        "steps_count": len(payload.dag_steps),
        "status": "active"
    }

# 3. Plugin Marketplace Registry
@router.get("/plugins", response_model=List[Dict])
async def list_available_plugins(
    current_user: models.User = Depends(get_current_user)
):
    return [
        {"plugin_id": "pl_diffusion_v2", "name": "Stable Diffusion XL Render Engine", "version": "2.4.0", "installed": "pl_diffusion_v2" in installed_plugins},
        {"plugin_id": "pl_sub_whisper", "name": "WhisperX Timestamp Alignment", "version": "1.2.0", "installed": "pl_sub_whisper" in installed_plugins},
        {"plugin_id": "pl_dub_demucs", "name": "Demucs Dub Isolator", "version": "3.0.0", "installed": "pl_dub_demucs" in installed_plugins}
    ]

@router.post("/plugins/install", status_code=status.HTTP_200_OK)
async def install_marketplace_plugin(
    payload: schemas.PluginInstall,
    current_user: models.User = Depends(get_current_user)
):
    # Security check: verify admin role
    if current_user.role not in ["admin", "owner", "Owner", "Admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Only Admin roles can install custom plugins"
        )
        
    installed_plugins[payload.plugin_id] = payload.version
    return {"status": "installed", "plugin_id": payload.plugin_id, "version": payload.version}

# 4. Billing Ledger Operations
@router.post("/billing/ledger/transaction", status_code=status.HTTP_201_CREATED)
async def create_ledger_billing_transaction(
    workspace_id: str,
    payload: schemas.BillingTransaction,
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
    if not membership or membership.role not in ["Owner", "Admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Only Owner or Admin can write financial transactions"
        )
        
    # Get workspace to update credit totalizer
    workspace_result = await db.execute(select(models.Workspace).where(models.Workspace.id == workspace_id))
    workspace = workspace_result.scalars().first()
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")
        
    new_ledger = models.BillingLedger(
        workspace_id=workspace_id,
        amount=payload.amount,
        transaction_type=payload.transaction_type,
        reference=payload.reference
    )
    db.add(new_ledger)
    
    # Update total credits on workspace
    workspace.credits += payload.amount
    await db.commit()
    
    return {
        "transaction_id": str(new_ledger.id),
        "new_credit_balance": workspace.credits
    }

# 5. Team Workspace Invitations
@router.post("/workspaces/{workspace_id}/invite", status_code=status.HTTP_200_OK)
async def invite_workspace_collaborator(
    workspace_id: str,
    payload: schemas.InviteMember,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Check permissions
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
            detail="Forbidden: Only Owner or Admin can invite team members"
        )
        
    # Fetch target user from user coordinates
    user_result = await db.execute(select(models.User).where(models.User.email == payload.email))
    target_user = user_result.scalars().first()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Target user email coordinates not registered on the platform"
        )
        
    # Write workspace membership mapping
    new_member = models.WorkspaceMember(
        workspace_id=workspace_id,
        user_id=target_user.id,
        role=payload.role
    )
    db.add(new_member)
    await db.commit()
    return {"status": "success", "message": f"User {payload.email} added to workspace as {payload.role}"}

# 6. Admin Panel Adjustments
@router.put("/admin/settings", status_code=status.HTTP_200_OK)
async def update_global_admin_settings(
    settings_dict: dict,
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role not in ["admin", "owner", "Owner", "Admin"]:
         raise HTTPException(status_code=403, detail="Forbidden")
         
    admin_configs.update(settings_dict)
    return {"status": "updated", "current_configs": admin_configs}

@router.get("/workspaces", response_model=List[schemas.WorkspaceResponse])
async def list_user_workspaces(
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = (
        select(models.Workspace)
        .join(models.WorkspaceMember, models.WorkspaceMember.workspace_id == models.Workspace.id)
        .where(models.WorkspaceMember.user_id == current_user.id)
    )
    result = await db.execute(query)
    return result.scalars().all()
