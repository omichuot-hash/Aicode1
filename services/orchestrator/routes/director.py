from typing import Dict, Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, status
from pydantic import BaseModel
from services.orchestrator import models
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.infrastructure.director import DirectorEngine
from services.orchestrator.database import get_db
from sqlalchemy.ext.asyncio import AsyncSession
import uuid

router = APIRouter(prefix="/director", tags=["AI Director Enterprise"])

# Global director engine singleton
director_engine = DirectorEngine()

# ─── Schemas ───

class EstimateRequest(BaseModel):
    prompt: str

class RunWorkflowRequest(BaseModel):
    project_id: str
    prompt: str

class CancelWorkflowRequest(BaseModel):
    workflow_id: str

class ResumeWorkflowRequest(BaseModel):
    project_id: str
    workflow_id: str
    prompt: str

# ─── Endpoints ───

@router.post("/planner/estimate")
async def estimate_workflow(payload: EstimateRequest, current_user: models.User = Depends(get_current_user)):
    """
    Generate workflow task plan and estimate cost metrics before running.
    """
    plan = director_engine.generate_task_plan(payload.prompt)
    estimation = director_engine.estimate_workflow_cost(plan)
    return {
        "plan": plan,
        "estimation": estimation
    }

async def run_director_task_in_background(project_id: str, workflow_id: str, plan: Dict[str, List[str]], db_session: AsyncSession, resume: bool = False):
    """Async background worker task executor."""
    try:
        await director_engine.execute_plan(
            project_id=project_id,
            workflow_id=workflow_id,
            plan=plan,
            db=db_session,
            resume=resume
        )
    except Exception as e:
        director_engine.execution_states[workflow_id] = "failed"
        director_engine.log_workflow_msg(workflow_id, f"Fatal background execution exception: {str(e)}")

@router.post("/run")
async def run_workflow(
    payload: RunWorkflowRequest,
    background_tasks: BackgroundTasks,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Trigger AI Director Workflow execution in the background.
    """
    workflow_id = str(uuid.uuid4())
    plan = director_engine.generate_task_plan(payload.prompt)
    
    # Initialize state
    director_engine.execution_states[workflow_id] = "queued"
    director_engine.workflow_logs[workflow_id] = []
    director_engine.log_workflow_msg(workflow_id, f"Workflow queued by user {current_user.email}")

    # Dispatch to background thread execution
    background_tasks.add_task(
        run_director_task_in_background,
        payload.project_id,
        workflow_id,
        plan,
        db
    )
    
    return {
        "status": "queued",
        "workflow_id": workflow_id,
        "plan": plan
    }

@router.post("/cancel")
async def cancel_workflow(payload: CancelWorkflowRequest, current_user: models.User = Depends(get_current_user)):
    """
    Cancel a running workflow job.
    """
    status = director_engine.execution_states.get(payload.workflow_id)
    if not status:
        raise HTTPException(status_code=404, detail="Workflow not found.")
    
    director_engine.cancel_workflow(payload.workflow_id)
    return {"status": "cancelling", "workflow_id": payload.workflow_id}

@router.post("/resume")
async def resume_workflow(
    payload: ResumeWorkflowRequest,
    background_tasks: BackgroundTasks,
    current_user: models.User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Resume an interrupted workflow execution from checkpoint.
    """
    status = director_engine.execution_states.get(payload.workflow_id)
    if status != "cancelled":
        raise HTTPException(status_code=400, detail=f"Cannot resume workflow in status: {status}")

    plan = director_engine.generate_task_plan(payload.prompt)
    director_engine.execution_states[payload.workflow_id] = "queued"
    director_engine.log_workflow_msg(payload.workflow_id, "Resuming workflow execution from checkpoint.")

    background_tasks.add_task(
        run_director_task_in_background,
        payload.project_id,
        payload.workflow_id,
        plan,
        db,
        True # Resume = True
    )

    return {"status": "resumed", "workflow_id": payload.workflow_id}

@router.get("/status/{workflow_id}")
async def get_workflow_status(workflow_id: str, current_user: models.User = Depends(get_current_user)):
    """
    Retrieve execution status, logs, cost, and shared context memory for a given workflow.
    """
    status = director_engine.execution_states.get(workflow_id)
    if not status:
        raise HTTPException(status_code=404, detail="Workflow not found.")

    return {
        "workflow_id": workflow_id,
        "status": status,
        "total_cost_usd": round(director_engine.workflow_costs.get(workflow_id, 0.0), 2),
        "shared_context_keys": list(director_engine.shared_context.keys()),
        "logs": director_engine.workflow_logs.get(workflow_id, [])
    }

@router.get("/monitor")
async def get_resource_monitor(current_user: models.User = Depends(get_current_user)):
    """
    Get live GPU/VRAM scheduler allocation status and global orchestrator stats.
    """
    return {
        "vram": {
            "total_gb": director_engine.total_vram_gb,
            "allocated_gb": director_engine.allocated_vram_gb,
            "utilization_pct": round(director_engine.allocated_vram_gb / director_engine.total_vram_gb * 100.0, 1)
        },
        "analytics": {
            "global_model_success_rate": director_engine.model_success_rate,
            "provider_success_rates": director_engine.provider_success_rates,
            "cumulative_api_costs_usd": sum(director_engine.workflow_costs.values())
        }
    }

@router.get("/logs/{workflow_id}")
async def get_workflow_logs(workflow_id: str, current_user: models.User = Depends(get_current_user)):
    """
    Get raw execution logs list for the given workflow.
    """
    logs = director_engine.workflow_logs.get(workflow_id)
    if logs is None:
        raise HTTPException(status_code=404, detail="Logs for target workflow not found.")
    return {"logs": logs}
