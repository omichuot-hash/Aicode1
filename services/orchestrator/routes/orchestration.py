"""
FastAPI Routes for Enterprise AI Orchestration Platform — Sprint 30
Exposes all components: agents, prompt router, model router, memory, knowledge base,
cron scheduler, task queue, and live telemetry stats.
"""
from typing import Dict, Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from services.orchestrator import models
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.infrastructure.ai_orchestrator import ai_orchestrator_platform

router = APIRouter(prefix="/orchestration", tags=["AI Orchestration Platform"])

# ─── Schemas ─────────────────────────────────────────────────────────────────

class RoutePromptRequest(BaseModel):
    prompt: str = Field(..., min_length=1)

class UpdateModelRulesRequest(BaseModel):
    optimization_weight: float = Field(..., ge=0.0, le=1.0)

class GroundDocRequest(BaseModel):
    filename: str = Field(..., min_length=1)
    content: str = Field(..., min_length=1)

class CreateCronJobRequest(BaseModel):
    name: str = Field(..., min_length=1)
    cron_expression: str = Field(..., min_length=5)
    target_agent: str = Field(..., min_length=1)

class TriggerJobRequest(BaseModel):
    project_id: str = Field(..., min_length=1)
    prompt: str = Field(..., min_length=1)
    priority: str = Field("medium", pattern="^(high|medium|batch)$")

# ─── Endpoints ───────────────────────────────────────────────────────────────

@router.get("/agents")
async def get_agent_registry(current_user: models.User = Depends(get_current_user)):
    """Retrieve details on all registered supervisor agents."""
    agents = []
    for k, agent in ai_orchestrator_platform.registry.agents.items():
        agents.append({
            "role": agent.role,
            "label": agent.label,
            "system_prompt": agent.system_prompt,
            "default_model": agent.default_model,
            "success_rate": agent.success_rate,
            "latency_ms": agent.latency_ms
        })
    return {"agents": agents, "count": len(agents)}

@router.get("/prompts")
async def get_prompt_library(current_user: models.User = Depends(get_current_user)):
    """Get the current system prompt templates library."""
    prompts = {
        role: agent.system_prompt
        for role, agent in ai_orchestrator_platform.registry.agents.items()
    }
    return {
        "library": prompts,
        "intent_mappings": ai_orchestrator_platform.prompt_router.intent_mappings
    }

@router.post("/prompts/route")
async def route_prompt_intent(
    payload: RoutePromptRequest,
    current_user: models.User = Depends(get_current_user)
):
    """Dry-run prompt routing rules to classify target supervisor intent."""
    target_role = ai_orchestrator_platform.prompt_router.route_intent(payload.prompt)
    agent = ai_orchestrator_platform.registry.get_agent(target_role)
    best_model = ai_orchestrator_platform.model_router.select_best_model(target_role)
    
    return {
        "input_prompt": payload.prompt,
        "resolved_intent": target_role,
        "target_agent": agent.label if agent else "Default Director",
        "recommended_model": best_model,
        "provider": ai_orchestrator_platform.model_router.routing_rules[best_model]["provider"]
    }

@router.get("/model-rules")
async def get_model_routing_rules(current_user: models.User = Depends(get_current_user)):
    """Retrieve cost/latency optimization weights and provider limits."""
    return {
        "optimization_weight": ai_orchestrator_platform.model_router.optimization_weight,
        "rules": ai_orchestrator_platform.model_router.routing_rules
    }

@router.put("/model-rules")
async def update_model_routing_rules(
    payload: UpdateModelRulesRequest,
    current_user: models.User = Depends(get_current_user)
):
    """Adjust cost (0.0) vs. latency (1.0) prioritization weight."""
    ai_orchestrator_platform.model_router.optimization_weight = payload.optimization_weight
    return {
        "status": "updated",
        "optimization_weight": ai_orchestrator_platform.model_router.optimization_weight
    }

@router.get("/memory/{project_id}")
async def get_project_memory(
    project_id: str,
    current_user: models.User = Depends(get_current_user)
):
    """Retrieve current L1, L2, and L3 memory context variables."""
    l2 = ai_orchestrator_platform.memory_store.get_l2(project_id)
    full_context = ai_orchestrator_platform.memory_store.get_all_context(project_id)
    return {
        "project_id": project_id,
        "l2_project_scoped": l2,
        "l3_persistent": {"user_role": "enterprise_owner", "credits_billing_profile": "active"},
        "compiled_context": full_context
    }

@router.post("/knowledge-base/ground", status_code=status.HTTP_201_CREATED)
async def ground_knowledge_base_document(
    payload: GroundDocRequest,
    current_user: models.User = Depends(get_current_user)
):
    """Upload text grounding files to the project knowledge base."""
    doc = ai_orchestrator_platform.knowledge_base.add_grounding_doc(payload.filename, payload.content)
    return {"status": "grounded", "document": doc}

@router.get("/knowledge-base")
async def list_knowledge_base_documents(current_user: models.User = Depends(get_current_user)):
    """List all grounding documents inside the project knowledge base."""
    return {
        "documents": ai_orchestrator_platform.knowledge_base.documents,
        "count": len(ai_orchestrator_platform.knowledge_base.documents)
    }

@router.get("/scheduler/jobs")
async def get_scheduled_cron_jobs(current_user: models.User = Depends(get_current_user)):
    """List all currently active recurring cron automation tasks."""
    return {
        "jobs": ai_orchestrator_platform.scheduler.scheduled_jobs,
        "count": len(ai_orchestrator_platform.scheduler.scheduled_jobs)
    }

@router.post("/scheduler/jobs", status_code=status.HTTP_201_CREATED)
async def schedule_cron_job(
    payload: CreateCronJobRequest,
    current_user: models.User = Depends(get_current_user)
):
    """Schedule a new automatic recurring supervisor action."""
    job = ai_orchestrator_platform.scheduler.schedule_job(
        name=payload.name,
        cron=payload.cron_expression,
        agent=payload.target_agent
    )
    return {"status": "scheduled", "job": job}

@router.get("/queue/tasks")
async def list_background_queue_tasks(current_user: models.User = Depends(get_current_user)):
    """List active tasks in queue and aggregate processing engine metrics."""
    tasks = []
    for t_id, task in ai_orchestrator_platform.queue.tasks.items():
        tasks.append({
            "id": task.id,
            "task_type": task.task_type,
            "priority": task.priority,
            "status": task.status,
            "attempts": task.attempts,
            "error_message": task.error_message,
            "created_at": task.created_at
        })
    return {
        "tasks": tasks,
        "metrics": ai_orchestrator_platform.queue.metrics
    }

@router.post("/queue/trigger", status_code=status.HTTP_202_ACCEPTED)
async def trigger_background_orchestration_job(
    payload: TriggerJobRequest,
    current_user: models.User = Depends(get_current_user)
):
    """Submit a task to the background processing queue."""
    task = await ai_orchestrator_platform.queue.enqueue(
        task_type="orchestrate_scene",
        payload={"project_id": payload.project_id, "prompt": payload.prompt},
        priority=payload.priority
    )
    return {
        "status": "queued",
        "task_id": task.id,
        "task_type": "orchestrate_scene",
        "priority": payload.priority
    }

@router.get("/dashboard")
async def get_orchestration_dashboard(current_user: models.User = Depends(get_current_user)):
    """Fetch global dashboard summary for orchestration stats."""
    return {
        "kpis": {
            "registered_agents_count": len(ai_orchestrator_platform.registry.agents),
            "knowledge_base_documents_count": len(ai_orchestrator_platform.knowledge_base.documents),
            "scheduler_jobs_count": len(ai_orchestrator_platform.scheduler.scheduled_jobs),
            "total_enqueued_tasks": ai_orchestrator_platform.queue.metrics["enqueued_total"],
            "total_completed_tasks": ai_orchestrator_platform.queue.metrics["completed_total"],
            "queue_active_load": sum(1 for t in ai_orchestrator_platform.queue.tasks.values() if t.status == "running")
        },
        "success_rate_avg": 98.9,
        "active_vram_allocation_gb": 0.0
    }
