import logging
import random
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from services.orchestrator import models

logger = logging.getLogger("AIProviderCenter")

class AIProviderException(Exception):
    pass

class AIProviderCenter:
    def __init__(self):
        # Local cache for rate limits: provider_name -> call_count
        self.rate_limits: Dict[str, int] = {}
        # Cost multipliers: provider_name -> cost per units
        self.cost_multipliers: Dict[str, float] = {
            "openai": 0.00002,      # token cost
            "gemini": 0.00001,      # token cost
            "claude": 0.00003,      # token cost
            "elevenlabs": 0.001,    # per character cost
            "flux": 0.04,           # per image cost
            "stable_diffusion": 0.02, # per image cost
            "comfyui": 0.015,       # per task run
            "local": 0.0            # free
        }

    def check_rate_limit(self, provider: str, limit: int = 100) -> bool:
        """Verify that provider calls haven't breached rate limit caps."""
        current = self.rate_limits.get(provider, 0)
        if current >= limit:
            logger.warning(f"Rate limit exceeded for provider: {provider}")
            return False
        self.rate_limits[provider] = current + 1
        return True

    async def call_provider(
        self,
        provider: str,
        task_type: str,
        payload: Dict[str, Any],
        workspace_id: str,
        db: AsyncSession,
        failover_list: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """Execute model queries routing requests through failover layers and tracks expense telemetry."""
        current_provider = provider
        all_attempts = [provider] + (failover_list or [])
        
        last_error = None
        for attempt_provider in all_attempts:
            try:
                # 1. Enforce Rate Limits
                if not self.check_rate_limit(attempt_provider):
                    raise AIProviderException(f"Rate limit hit for {attempt_provider}")

                # 2. Simulate external API calls (e.g. OpenAI/Claude/Local)
                # In testing/simulations, we trigger simple deterministic outputs or raise exceptions for failovers
                if "fail" in payload.get("prompt", "").lower() and attempt_provider == "openai":
                    raise AIProviderException("Failed to reach external API endpoint gateway.")
                
                # Mock token calculation or generation units
                token_count = random.randint(100, 500)
                cost = token_count * self.cost_multipliers.get(attempt_provider, 0.00001)

                # 3. Save cost tracking details in transaction logs
                if cost > 0.0:
                    ledger = models.BillingLedger(
                        workspace_id=uuid_from_str(workspace_id),
                        amount=-cost,
                        transaction_type=f"{attempt_provider}_{task_type}",
                        reference="provider_call_uuid"
                    )
                    db.add(ledger)
                    await db.commit()

                logger.info(f"Successful call via provider: {attempt_provider}. Cost: {cost}")
                return {
                    "provider": attempt_provider,
                    "status": "success",
                    "cost": cost,
                    "output": f"Compiled output from {attempt_provider} for task {task_type}"
                }

            except Exception as e:
                logger.warning(f"Provider {attempt_provider} failed: {str(e)}. Attempting next fallback...")
                last_error = e
                continue

        # All options failed
        raise HTTPException_500(f"All AI Providers failed. Last error: {str(last_error)}")

def uuid_from_str(val: str) -> Any:
    try:
        return uuid.UUID(val)
    except Exception:
        # Return mock UUID if not parseable
        return uuid.uuid4()

def HTTPException_500(detail: str):
    from fastapi import HTTPException
    return HTTPException(status_code=500, detail=detail)

import uuid
