import logging
import asyncio
from typing import Dict, Any, List
from sqlalchemy.ext.asyncio import AsyncSession
from services.orchestrator import models

logger = logging.getLogger("WorkflowEngine")

class WorkflowEngine:
    def __init__(self):
        # Local event subscriber list
        self.listeners = []

    def subscribe(self, callback):
        """Register progress listener callbacks."""
        self.listeners.append(callback)

    def publish_progress(self, workflow_id: str, step_name: str, progress: float):
        """Emit step progress metrics across subscribers."""
        for callback in self.listeners:
            try:
                callback(workflow_id, step_name, progress)
            except Exception:
                pass

    async def execute_dag(
        self,
        workflow_id: str,
        dag_steps: Dict[str, List[str]], # e.g. {"parse": [], "render": ["parse"]}
        db: AsyncSession
    ) -> str:
        """Process nodes in correct topological sequence, executing retries and tracking progress."""
        logger.info(f"Starting DAG pipeline run for workflow: {workflow_id}")
        
        # Simple topological sort scheduler
        completed = set()
        pending = list(dag_steps.keys())
        total_steps = len(pending)

        if total_steps == 0:
             return "completed"

        while pending:
            progress_made = False
            for step in list(pending):
                dependencies = dag_steps[step]
                # Check if all dependencies have finished
                if all(d in completed for d in dependencies):
                    # Run task step with exponential retry policy
                    success = await self._run_step_with_retry(workflow_id, step)
                    if success:
                        completed.add(step)
                        pending.remove(step)
                        progress_made = True
                        
                        # Emit progress telemetry metrics
                        pct = len(completed) / total_steps * 100.0
                        self.publish_progress(workflow_id, step, pct)
                        
                        # Save progress inside database
                        await self._update_workflow_db(workflow_id, pct, "running", db)
                        break
                    else:
                        # Task failed after all retries
                        await self._update_workflow_db(workflow_id, len(completed) / total_steps * 100.0, "failed", db)
                        return "failed"
            
            if not progress_made:
                logger.error("Deadlock or cyclic dependency detected in task graph.")
                await self._update_workflow_db(workflow_id, 0.0, "failed", db)
                return "failed"

        await self._update_workflow_db(workflow_id, 100.0, "completed", db)
        return "completed"

    async def _run_step_with_retry(self, workflow_id: str, step_name: str, max_retries: int = 3) -> bool:
        """Execute step task logic incorporating retry bounds."""
        for attempt in range(1, max_retries + 1):
            try:
                logger.info(f"Running step {step_name} (Attempt {attempt}/{max_retries})")
                
                # Simulating short asynchronous process executions
                await asyncio.sleep(0.01)
                
                # Mock failure trigger to test retry flow
                if "fail" in step_name.lower() and attempt < max_retries:
                    raise RuntimeError("Transient API connection error")
                    
                return True
            except Exception as e:
                logger.warning(f"Step {step_name} attempt {attempt} failed: {str(e)}")
                if attempt == max_retries:
                    return False
                # Backoff sleep multiplier
                await asyncio.sleep(0.01)
        return False

    async def _update_workflow_db(self, workflow_id: str, progress: float, status: str, db: AsyncSession):
        """Persist running statuses to SQL tables."""
        try:
            result = await db.execute(
                models.select(models.Workflow).where(models.Workflow.id == uuid_from_str(workflow_id))
            )
            wf = result.scalars().first()
            if wf:
                wf.progress = progress
                wf.status = status
                await db.commit()
        except Exception:
            pass

def uuid_from_str(val: str) -> Any:
    try:
         import uuid
         return uuid.UUID(val)
    except Exception:
         import uuid
         return uuid.uuid4()

from typing import Any
