from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from services.orchestrator import models
from services.orchestrator.routes.auth import get_current_user
import uuid

router = APIRouter(prefix="/analytics", tags=["Enterprise Analytics"])

# ─── Mock Database stores ───

alerts_history: List[Dict[str, Any]] = [
    {"id": "alert_01", "level": "warning", "message": "Peak VRAM utilization exceeded 85% on worker_local_01.", "timestamp": "2026-07-05T14:00:00Z"},
    {"id": "alert_02", "level": "critical", "message": "Outage detected on Claude provider service endpoints.", "timestamp": "2026-07-05T14:15:00Z"}
]

alerting_rules: Dict[str, Any] = {
    "vram_threshold_pct": 90,
    "cost_alert_threshold_usd": 10.0,
    "error_rate_threshold_pct": 5
}

# ─── Schemas ───

class RuleUpdatePayload(BaseModel):
    vram_threshold_pct: int = Field(90, ge=10, le=100)
    cost_alert_threshold_usd: float = Field(10.0, ge=1.0)
    error_rate_threshold_pct: int = Field(5, ge=1, le=50)

# ─── Endpoints ───

@router.get("/dashboard")
async def get_dashboard_metrics(current_user: models.User = Depends(get_current_user)):
    """Fetch aggregated token usage metrics, GPU load counters, and VRAM efficiency statistics."""
    return {
        "kpis": {
            "total_tokens_consumed": 2450000,
            "average_gpu_utilization_pct": 42.5,
            "peak_vram_allocated_gb": 13.8,
            "cumulative_usd_billing": 124.50
        },
        "charts": {
            "token_usage_weekly": [
                {"day": "Mon", "tokens": 300000},
                {"day": "Tue", "tokens": 420000},
                {"day": "Wed", "tokens": 380000},
                {"day": "Thu", "tokens": 510000},
                {"day": "Fri", "tokens": 440000},
                {"day": "Sat", "tokens": 200000},
                {"day": "Sun", "tokens": 200000}
            ],
            "vram_allocation_weekly_gb": [
                {"day": "Mon", "vram": 8.5},
                {"day": "Tue", "vram": 12.0},
                {"day": "Wed", "vram": 11.2},
                {"day": "Thu", "vram": 13.8},
                {"day": "Fri", "vram": 12.5},
                {"day": "Sat", "vram": 4.0},
                {"day": "Sun", "vram": 4.0}
            ]
        }
    }

@router.get("/agents")
async def get_agent_metrics(current_user: models.User = Depends(get_current_user)):
    """Fetch individual AI Agent performance and task success ratios."""
    return [
        {"agent": "ScreenwriterAgent", "calls_count": 850, "success_rate_pct": 98.5, "avg_latency_ms": 320},
        {"agent": "StoryboardAgent", "calls_count": 420, "success_rate_pct": 95.2, "avg_latency_ms": 1450},
        {"agent": "VoiceAgent", "calls_count": 680, "success_rate_pct": 99.1, "avg_latency_ms": 580},
        {"agent": "ComposerAgent", "calls_count": 120, "success_rate_pct": 92.4, "avg_latency_ms": 1100}
    ]

@router.get("/workflows")
async def get_workflow_metrics(current_user: models.User = Depends(get_current_user)):
    """Fetch visual builder DAG pipelines execution completion rates and latency benchmarks."""
    return {
        "total_dag_executions": 340,
        "completion_success_rate_pct": 96.8,
        "average_dag_run_duration_seconds": 18.4,
        "cached_steps_savings_usd": 24.50
    }

@router.get("/projects")
async def get_project_analytics(current_user: models.User = Depends(get_current_user)):
    """Fetch resource consumption broken down per cinematic production project."""
    return [
        {"project_id": "proj_draft_01", "name": "Cyberpunk Cinematic Intro", "tokens_count": 1200000, "renders_count": 14, "cost_usd": 45.20},
        {"project_id": "proj_draft_02", "name": "Noir Detective Dialogue Sequence", "tokens_count": 850000, "renders_count": 8, "cost_usd": 28.90},
        {"project_id": "proj_draft_03", "name": "Nature Documentary Narration", "tokens_count": 400000, "renders_count": 3, "cost_usd": 12.40}
    ]

@router.get("/users")
async def get_user_analytics(current_user: models.User = Depends(get_current_user)):
    """Fetch action telemetry count breakdowns per team member."""
    return [
        {"email": "director@filmai.com", "actions_count": 520, "last_active": "2026-07-05T14:30:00Z", "role": "Director"},
        {"email": "editor@filmai.com", "actions_count": 340, "last_active": "2026-07-05T14:25:00Z", "role": "Editor"},
        {"email": "producer@filmai.com", "actions_count": 180, "last_active": "2026-07-05T14:10:00Z", "role": "Producer"}
    ]

@router.get("/errors")
async def get_error_analytics(current_user: models.User = Depends(get_current_user)):
    """Fetch distributions profiles of system error events."""
    return [
        {"error_type": "ProviderOutageError", "count": 6, "affected_workflows_count": 4},
        {"error_type": "VRAMLimitExceeded", "count": 4, "affected_workflows_count": 4},
        {"error_type": "RenderTimeoutError", "count": 3, "affected_workflows_count": 2},
        {"error_type": "InsufficentCreditsError", "count": 1, "affected_workflows_count": 1}
    ]

@router.get("/alerts")
async def get_alerts_history(current_user: models.User = Depends(get_current_user)):
    """List active warnings and system threshold alerts logs."""
    return {"alerts": alerts_history, "count": len(alerts_history)}

@router.post("/alerts/rules")
async def configure_alerting_rules(payload: RuleUpdatePayload, current_user: models.User = Depends(get_current_user)):
    """Configure alerting metrics threshold parameters."""
    alerting_rules["vram_threshold_pct"] = payload.vram_threshold_pct
    alerting_rules["cost_alert_threshold_usd"] = payload.cost_alert_threshold_usd
    alerting_rules["error_rate_threshold_pct"] = payload.error_rate_threshold_pct
    return {"status": "updated", "rules": alerting_rules}
