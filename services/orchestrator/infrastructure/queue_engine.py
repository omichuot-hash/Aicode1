import asyncio
import time
import uuid
import inspect
from typing import Dict, Any, Callable, List, Optional
from services.orchestrator.infrastructure.logging_engine import studio_logger

class QueueTask:
    """
    Data structure representing a background task in the queue.
    """
    def __init__(self, task_type: str, payload: Dict[str, Any], priority: str = "medium"):
        self.id = f"task_{uuid.uuid4().hex[:12]}"
        self.task_type = task_type
        self.payload = payload
        self.priority = priority  # high, medium, batch
        self.status = "pending"  # pending, running, completed, failed, dlq
        self.attempts = 0
        self.max_retries = 3
        self.created_at = time.time()
        self.error_message: Optional[str] = None

class QueueEngine:
    """
    Mock Queue Broker managing state transformations and backoff retries.
    """
    def __init__(self):
        self.tasks: Dict[str, QueueTask] = {}
        self.handlers: Dict[str, Callable[[QueueTask], Any]] = {}
        self.metrics = {
            "enqueued_total": 0,
            "completed_total": 0,
            "failed_total": 0,
            "dlq_total": 0
        }

    def register_handler(self, task_type: str, handler: Callable[[QueueTask], Any]) -> None:
        self.handlers[task_type] = handler

    async def enqueue(self, task_type: str, payload: Dict[str, Any], priority: str = "medium") -> QueueTask:
        task = QueueTask(task_type, payload, priority)
        self.tasks[task.id] = task
        self.metrics["enqueued_total"] += 1
        
        studio_logger.info(
            f"Task enqueued to priority list",
            extra={"extra_attrs": {"task_id": task.id, "task_type": task_type, "priority": priority}}
        )
        
        # Async background trigger
        asyncio.create_task(self.dispatch(task))
        return task

    async def dispatch(self, task: QueueTask) -> None:
        task.status = "running"
        task.attempts += 1
        
        handler = self.handlers.get(task.task_type)
        if not handler:
            task.status = "failed"
            task.error_message = f"No handler registered for task type: {task.task_type}"
            self.metrics["failed_total"] += 1
            return

        try:
            # Execute handler (supports both sync and async callbacks)
            if inspect.iscoroutinefunction(handler):
                await handler(task)
            else:
                handler(task)
                
            task.status = "completed"
            self.metrics["completed_total"] += 1
            studio_logger.info(
                f"Task successfully processed",
                extra={"extra_attrs": {"task_id": task.id, "status": task.status}}
            )
        except Exception as e:
            task.error_message = str(e)
            studio_logger.error(
                f"Task failed execution",
                extra={"extra_attrs": {"task_id": task.id, "attempt": task.attempts, "error": str(e)}}
            )
            
            if task.attempts < task.max_retries:
                # Exponential backoff retry loop
                backoff_delay = 2 ** task.attempts
                studio_logger.info(
                    f"Scheduling retry after backoff delay",
                    extra={"extra_attrs": {"task_id": task.id, "delay_sec": backoff_delay}}
                )
                await asyncio.sleep(backoff_delay)
                await self.dispatch(task)
            else:
                task.status = "dlq"
                self.metrics["dlq_total"] += 1
                studio_logger.error(
                    f"Task exceeded max retries, sent to Dead-Letter Queue (DLQ)",
                    extra={"extra_attrs": {"task_id": task.id}}
                )

    def get_status(self, task_id: str) -> Optional[Dict[str, Any]]:
        task = self.tasks.get(task_id)
        if not task:
            return None
        return {
            "task_id": task.id,
            "task_type": task.task_type,
            "status": task.status,
            "attempts": task.attempts,
            "error_message": task.error_message
        }

# Singleton Queue Engine reference
background_queue = QueueEngine()
