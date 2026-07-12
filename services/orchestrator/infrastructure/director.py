import logging
import asyncio
import uuid
import random
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from services.orchestrator import models
from services.orchestrator.infrastructure.agent_runtime import (
    DirectorAgent,
    ScreenwriterAgent,
    StoryboardAgent,
    VoiceAgent,
    SubtitleQAAgent,
    RenderAgent
)

logger = logging.getLogger("DirectorEngine")

class DirectorEngine:
    """
    Intelligent orchestration layer coordinates all FilmAI production modules, 
    managing VRAM constraints, API costs, fallovers, and background worker threads.
    """
    def __init__(self):
        # Spawns specialized agents instances
        self.agents = {
            "director": DirectorAgent(),
            "screenwriter": ScreenwriterAgent(),
            "storyboard": StoryboardAgent(),
            "voice": VoiceAgent(),
            "subtitle_qa": SubtitleQAAgent(),
            "render": RenderAgent()
        }
        # Shared context memory store
        self.shared_context: Dict[str, Any] = {}
        # Event stream subscribers
        self.event_subscribers = []
        # Active execution statuses: workflow_id -> status
        self.execution_states: Dict[str, str] = {}
        
        # ─── VRAM / GPU Resource Scheduler ───
        self.total_vram_gb = 16.0
        self.allocated_vram_gb = 0.0
        self.vram_requirements = {
            "screenplay_write": 0.0,
            "storyboard_generate": 4.0,   # Diffusion model load
            "synthesize_voice": 2.0,      # TTS model load
            "composite_render": 8.0,      # Video compositor load
            "subtitle_qa_checks": 0.5     # QA NLP load
        }

        # ─── Cost Tracker & Logs Cache ───
        self.workflow_costs: Dict[str, float] = {}
        self.workflow_logs: Dict[str, List[str]] = {}
        
        # ─── Provider Stats ───
        self.model_success_rate = 98.6
        self.provider_success_rates = {
            "openai": 98.4,
            "gemini": 99.2,
            "claude": 97.9,
            "local": 100.0
        }

    def subscribe_events(self, callback):
        """Subscribe to dynamic agent collaboration event streams."""
        self.event_subscribers.append(callback)

    def emit_event(self, workflow_id: str, event_type: str, data: Dict[str, Any]):
        """Emit real-time events to all registered subscribers."""
        for callback in self.event_subscribers:
            try:
                callback(workflow_id, event_type, data)
            except Exception:
                pass

    def log_workflow_msg(self, workflow_id: str, message: str):
        """Append a log statement with a timestamp to the workflow execution logs."""
        if workflow_id not in self.workflow_logs:
            self.workflow_logs[workflow_id] = []
        log_entry = f"[{logging.getLevelName(logging.INFO)}] {message}"
        self.workflow_logs[workflow_id].append(log_entry)
        logger.info(message)

    def generate_task_plan(self, prompt: str) -> Dict[str, List[str]]:
        """Task Planner: Parses user requirements to output topological execution DAG dependencies."""
        plan = {
            "screenplay_write": []
        }
        p_lower = prompt.lower()
        if "storyboard" in p_lower or "visual" in p_lower:
            plan["storyboard_generate"] = ["screenplay_write"]
        if "voice" in p_lower or "audio" in p_lower:
            plan["synthesize_voice"] = ["screenplay_write"]
        if "render" in p_lower or "video" in p_lower:
            deps = ["screenplay_write"]
            if "storyboard_generate" in plan:
                deps.append("storyboard_generate")
            if "synthesize_voice" in plan:
                deps.append("synthesize_voice")
            plan["composite_render"] = deps
            plan["subtitle_qa_checks"] = ["composite_render"]
            
        return plan

    def estimate_workflow_cost(self, plan: Dict[str, List[str]]) -> Dict[str, Any]:
        """
        Pre-execution Planner: Estimates financial budget and VRAM schedules for the task.
        """
        estimated_vram = 0.0
        estimated_cost = 0.0
        
        # Calculate maximum concurrent VRAM load (peaks are based on overlapping steps)
        for step in plan.keys():
            vram_need = self.vram_requirements.get(step, 0.0)
            estimated_vram = max(estimated_vram, vram_need)
            
            # Simulated token cost mappings per agent API tasks
            if "screenplay" in step:
                estimated_cost += 0.15
            elif "storyboard" in step:
                estimated_cost += 0.85
            elif "voice" in step:
                estimated_cost += 0.40
            elif "render" in step:
                estimated_cost += 1.50
            else:
                estimated_cost += 0.05
                
        return {
            "estimated_cost_usd": round(estimated_cost, 2),
            "peak_vram_required_gb": estimated_vram,
            "vram_status": "Compatible" if estimated_vram <= self.total_vram_gb else "VRAM Overload warning"
        }

    async def execute_plan(
        self,
        project_id: str,
        workflow_id: str,
        plan: Dict[str, List[str]],
        db: AsyncSession,
        resume: bool = False
    ) -> str:
        """Executes multi-agent DAG task plans, managing state transitions, memory, and VRAM scheduling."""
        self.execution_states[workflow_id] = "running"
        self.workflow_costs[workflow_id] = 0.0
        
        self.log_workflow_msg(workflow_id, f"AI Director starting workflow: {workflow_id} (Resume={resume})")

        completed = set()
        pending = list(plan.keys())
        total_steps = len(pending)

        # Retrieve previously completed nodes if resuming
        if resume and "completed_nodes" in self.shared_context.get(workflow_id, {}):
            completed = set(self.shared_context[workflow_id]["completed_nodes"])
            pending = [step for step in pending if step not in completed]
            self.log_workflow_msg(workflow_id, f"Resuming checkpoint. Restored stages: {completed}")

        while pending:
            # Concurrency Cancellation Check
            if self.execution_states.get(workflow_id) == "cancelled":
                self.log_workflow_msg(workflow_id, "Workflow cancelled by operator request. Saving checkpoints.")
                if workflow_id not in self.shared_context:
                    self.shared_context[workflow_id] = {}
                self.shared_context[workflow_id]["completed_nodes"] = list(completed)
                return "cancelled"

            progress_made = False
            for step in list(pending):
                dependencies = plan[step]
                if all(d in completed for d in dependencies):
                    # 1. GPU/VRAM Scheduling allocation check
                    vram_needed = self.vram_requirements.get(step, 0.0)
                    if self.allocated_vram_gb + vram_needed > self.total_vram_gb:
                        self.log_workflow_msg(workflow_id, f"Waiting for GPU VRAM availability... Step '{step}' requires {vram_needed}GB (Current: {self.allocated_vram_gb}/{self.total_vram_gb}GB)")
                        await asyncio.sleep(0.02)
                        continue

                    # Allocate VRAM
                    self.allocated_vram_gb += vram_needed
                    self.log_workflow_msg(workflow_id, f"Allocated {vram_needed}GB VRAM for step '{step}'. Total active load: {self.allocated_vram_gb}GB")

                    # Map step to corresponding Agent
                    agent_key = self._get_agent_for_step(step)
                    agent = self.agents.get(agent_key, self.agents["director"])

                    # Build input payload combining prompt template and shared memory context data
                    prompt_input = f"Step: {step}. Shared Context: {str(self.shared_context)}"
                    self.emit_event(workflow_id, "agent_start", {"step": step, "agent": agent_key})
                    self.log_workflow_msg(workflow_id, f"Scheduled agent '{agent_key}' to run task: '{step}'")

                    # Execute agent query with exponential retry policy and provider fallback
                    success = False
                    providers_to_try = ["openai", "gemini", "claude", "local"]
                    
                    for provider in providers_to_try:
                        if success or self.execution_states.get(workflow_id) == "cancelled":
                            break

                        for attempt in range(1, 4):
                            try:
                                if self.execution_states.get(workflow_id) == "cancelled":
                                    break

                                res = await agent.execute_task(
                                    prompt=prompt_input,
                                    workspace_id=project_id,
                                    db=db,
                                    override_provider=provider
                                )
                                
                                # Update Shared Context Memory
                                self.shared_context[step] = res["data"]
                                
                                # Track simulated transaction cost
                                step_cost = 0.05 if provider == "local" else (0.15 if provider == "gemini" else 0.35)
                                self.workflow_costs[workflow_id] += step_cost
                                
                                # Record Agent Conversation history logs
                                conv = models.AgentConversation(
                                    project_id=uuid_from_str(project_id),
                                    agent_role=agent_key,
                                    prompt=prompt_input,
                                    response=res["data"]
                                )
                                db.add(conv)
                                await db.commit()
                                
                                self.log_workflow_msg(workflow_id, f"Step '{step}' completed by agent '{agent_key}' using provider '{provider}'. Cost: ${step_cost}")
                                success = True
                                break
                            except Exception as e:
                                self.log_workflow_msg(workflow_id, f"Agent scheduler retry {attempt} for step '{step}' using provider '{provider}' failed: {str(e)}")
                                await asyncio.sleep(0.01)

                    # Release VRAM
                    self.allocated_vram_gb -= vram_needed
                    self.log_workflow_msg(workflow_id, f"Released {vram_needed}GB VRAM for step '{step}'. Total active load: {self.allocated_vram_gb}GB")

                    if self.execution_states.get(workflow_id) == "cancelled":
                         break

                    if success:
                        completed.add(step)
                        pending.remove(step)
                        progress_made = True
                        
                        pct = len(completed) / total_steps * 100.0
                        self.emit_event(workflow_id, "step_complete", {"step": step, "progress": pct})
                        break
                    else:
                        self.log_workflow_msg(workflow_id, f"AI Director pipeline aborted at step: '{step}' (Model fallback failed)")
                        self.execution_states[workflow_id] = "failed"
                        return "failed"

            if self.execution_states.get(workflow_id) == "cancelled":
                continue

            if not progress_made:
                self.log_workflow_msg(workflow_id, "Cyclic dependencies detected in Director Task Planner.")
                self.execution_states[workflow_id] = "failed"
                return "failed"

        self.execution_states[workflow_id] = "completed"
        self.log_workflow_msg(workflow_id, f"AI Director workflow execution completed. Total cost: ${round(self.workflow_costs[workflow_id], 2)}")
        return "completed"

    def cancel_workflow(self, workflow_id: str):
        """Set the cancellation status flag for a running workflow."""
        if workflow_id in self.execution_states:
            self.execution_states[workflow_id] = "cancelled"
            self.log_workflow_msg(workflow_id, f"Cancellation request submitted for workflow: {workflow_id}")

    def _get_agent_for_step(self, step_name: str) -> str:
        """Route step name to corresponding agent executor key."""
        name = step_name.lower()
        if "screenplay" in name:
            return "screenwriter"
        elif "storyboard" in name:
            return "storyboard"
        elif "voice" in name:
            return "voice"
        elif "qa" in name or "audit" in name:
            return "subtitle_qa"
        elif "render" in name or "composite" in name:
            return "render"
        return "director"

def uuid_from_str(val: str) -> Any:
    try:
         return uuid.UUID(val)
    except Exception:
         return uuid.uuid4()
