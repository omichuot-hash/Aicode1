"""
AI Model Hub Router — Sprint 32
Coordinates AI provider status toggles, central models registry,
optimized auto-routing, provider benchmarks, and health diagnostics.
"""
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from services.orchestrator import models
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.infrastructure.multi_provider_engine import multi_provider_engine
import uuid

router = APIRouter(prefix="/model-hub", tags=["AI Model Hub Enterprise"])

# ─── Schemas ───

class ModelRegisterPayload(BaseModel):
    id: str = Field(..., min_length=1)
    name: str = Field(..., min_length=1)
    version: str = Field("v1.0")
    provider: str = Field(..., min_length=1)
    capabilities: List[str] = Field(default_factory=list)
    latency_ms: int = Field(300, ge=1)
    cost_per_1k_tokens: float = Field(0.002, ge=0.0)
    priority: int = Field(1, ge=1)
    fallbacks: List[str] = Field(default_factory=list)

class ProviderStatusPayload(BaseModel):
    provider_name: str
    status: str  # online, degraded, offline

class ModelRoutePayload(BaseModel):
    capability: str  # text, vision, audio, voice, image
    prompt: str
    target_model_id: Optional[str] = None

class OptimizeRoutePayload(BaseModel):
    capability: str
    strategy: str = Field("hybrid", pattern="^(cost|latency|hybrid)$")
    prompt: str
    target_model_id: Optional[str] = None

# ─── Endpoints ───

@router.get("/models")
async def list_models(current_user: models.User = Depends(get_current_user)):
    """List registered central models, capability metadata, latencies, and costs."""
    models_list = []
    for m in multi_provider_engine.models.values():
        models_list.append({
            "id": m.id,
            "name": m.name,
            "version": m.version,
            "provider": m.provider,
            "capabilities": m.capabilities,
            "latency_ms": m.latency_ms,
            "cost_per_1k_tokens": m.cost_per_1k_tokens,
            "priority": m.priority,
            "fallbacks": m.fallbacks
        })
    return {"models": models_list, "count": len(models_list)}

@router.post("/models")
async def register_model(
    payload: ModelRegisterPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Add a new custom model definition into the Model Hub."""
    m_id = multi_provider_engine.register_model_definition(payload.model_dump())
    return {"status": "success", "model_id": m_id}

@router.delete("/models/{model_id}")
async def delete_model(
    model_id: str,
    current_user: models.User = Depends(get_current_user)
):
    """Remove a model definition from the registry."""
    if model_id not in multi_provider_engine.models:
        raise HTTPException(status_code=404, detail="Model not found.")
    multi_provider_engine.delete_model_definition(model_id)
    return {"status": "deleted", "model_id": model_id}

@router.get("/providers")
async def list_providers(current_user: models.User = Depends(get_current_user)):
    """List all AI Providers and health/API status."""
    prov_dict = {}
    for p_name, p in multi_provider_engine.providers.items():
        prov_dict[p_name] = {
            "status": p.status,
            "api_key_set": p.api_key_set
        }
    return {"providers": prov_dict}

@router.post("/providers/status")
async def update_provider_status(
    payload: ProviderStatusPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Set provider status (online, degraded, offline) to verify failover sequences."""
    p_name = payload.provider_name.lower()
    if p_name not in multi_provider_engine.providers:
        raise HTTPException(status_code=404, detail="Provider not found.")
    multi_provider_engine.set_provider_status(p_name, payload.status)
    return {"status": "updated", "provider": p_name, "new_status": payload.status}

@router.post("/route")
async def route_model_request(
    payload: ModelRoutePayload,
    current_user: models.User = Depends(get_current_user)
):
    """
    Route request matching capability. If target model or provider is offline/degraded,
    automatically route to fallback models in sequential order.
    """
    try:
        # Backward-compatible call redirects to default hybrid route strategy
        res = multi_provider_engine.route_request_optimized(
            capability=payload.capability,
            strategy="hybrid",
            prompt=payload.prompt,
            target_model_id=payload.target_model_id
        )
        return res
    except ValueError as ve:
        raise HTTPException(status_code=503, detail=str(ve))

@router.post("/route/optimize")
async def route_optimized(
    payload: OptimizeRoutePayload,
    current_user: models.User = Depends(get_current_user)
):
    """Route requests utilizing targeted optimization logic (cost, latency, or hybrid)."""
    try:
        res = multi_provider_engine.route_request_optimized(
            capability=payload.capability,
            strategy=payload.strategy,
            prompt=payload.prompt,
            target_model_id=payload.target_model_id
        )
        return res
    except ValueError as ve:
        raise HTTPException(status_code=503, detail=str(ve))

@router.get("/benchmarks")
async def get_benchmarks(current_user: models.User = Depends(get_current_user)):
    """Retrieve detailed provider response latencies and reliability benchmark metrics."""
    benchmarks = multi_provider_engine.execute_provider_benchmarks()
    return {"benchmarks": benchmarks, "count": len(benchmarks)}

@router.post("/benchmark/run")
async def run_benchmark(current_user: models.User = Depends(get_current_user)):
    """Manually trigger latency & cost roundtrip benchmark sweep tests."""
    benchmarks = multi_provider_engine.execute_provider_benchmarks()
    return {"status": "success", "benchmarks": benchmarks}

@router.post("/providers/health-check")
async def trigger_health_check(current_user: models.User = Depends(get_current_user)):
    """Run connectivity status audits across all AI providers."""
    res = multi_provider_engine.execute_health_monitor()
    return res

@router.get("/metrics")
async def get_metrics(current_user: models.User = Depends(get_current_user)):
    """Fetch aggregated costs, tokens, and failover triggers count."""
    return multi_provider_engine.metrics
