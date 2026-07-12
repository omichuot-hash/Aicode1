import asyncio
import uuid
import logging
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from services.orchestrator import models
from .orchestrator import TranslationOrchestrator

logger = logging.getLogger("TranslationQueueWorker")

class PriorityQueueWorker:
    """
    In-memory async Priority Queue Worker simulating Celery/Redis behavior.
    Features: Priority sorting, Concurrency, Rate Limiting, Pause/Resume, and DLQ redirection.
    """
    def __init__(self, concurrency_limit: int = 3, rate_limit_delay_seconds: float = 0.1):
        self.queue: asyncio.PriorityQueue = asyncio.PriorityQueue()
        self.concurrency_limit = concurrency_limit
        self.rate_limit_delay_seconds = rate_limit_delay_seconds
        self.active_batches: Dict[uuid.UUID, str] = {}  # batch_id -> status ('running', 'paused', 'cancelled')
        self.worker_tasks: List[asyncio.Task] = []
        self._running = False

    def start(self):
        """Starts worker consumer pool loops."""
        if self._running:
            return
        self._running = True
        for i in range(self.concurrency_limit):
            t = asyncio.create_task(self._consumer_loop(i))
            self.worker_tasks.append(t)
        logger.info(f"Queue Worker started with concurrency limit = {self.concurrency_limit}")

    async def stop(self):
        """Gracefully stops consumer tasks."""
        self._running = False
        for t in self.worker_tasks:
            t.cancel()
        self.worker_tasks.clear()

    async def enqueue_segment(
        self,
        segment_id: uuid.UUID,
        batch_id: uuid.UUID,
        priority: int,
        text: str,
        workspace_id: uuid.UUID,
        provider: str,
        model: Optional[str] = None,
        prompt_profile: str = "donghua",
        custom_glossary: Dict[str, Any] = None
    ):
        """Enqueues a segment task. Higher priority number gets popped first (PriorityQueue sorts ascending, so we invert priority)."""
        task_payload = {
            "segment_id": segment_id,
            "batch_id": batch_id,
            "text": text,
            "workspace_id": workspace_id,
            "provider": provider,
            "model": model,
            "prompt_profile": prompt_profile,
            "custom_glossary": custom_glossary,
            "retries_left": 3
        }
        # PriorityQueue pops lowest value first, so priority=10 becomes -10 to pop before priority=1
        await self.queue.put((-priority, task_payload))

    async def _consumer_loop(self, worker_id: int):
        from services.orchestrator.database import AsyncSessionLocal
        
        while self._running:
            try:
                # Pop task from queue
                priority_val, payload = await self.queue.get()
                batch_uuid = payload["batch_id"]
                seg_uuid = payload["segment_id"]

                # A. Pause/Resume Check
                # If batch is paused, put task back and wait
                while self.active_batches.get(batch_uuid) == "paused":
                    await asyncio.sleep(0.5)
                
                # If batch is cancelled, discard task
                if self.active_batches.get(batch_uuid) == "cancelled":
                    self.queue.task_done()
                    continue

                # B. Rate Limiting delay
                await asyncio.sleep(self.rate_limit_delay_seconds)

                async with AsyncSessionLocal() as session:
                    # Update status to PREPROCESSING
                    seg_res = await session.execute(
                        select(models.TranslationSegment).where(models.TranslationSegment.id == seg_uuid)
                    )
                    segment = seg_res.scalars().first()
                    
                    if not segment:
                        self.queue.task_done()
                        continue
                        
                    segment.status = "PREPROCESSING"
                    await session.commit()

                    # C. Execute Translation
                    orchestrator = TranslationOrchestrator(session)
                    try:
                        # Move to TRANSLATING state
                        segment.status = "TRANSLATING"
                        await session.commit()

                        res = await orchestrator.translate_cue(
                            text=payload["text"],
                            workspace_id=payload["workspace_id"],
                            provider=payload["provider"],
                            model=payload["model"],
                            prompt_profile=payload["prompt_profile"],
                            custom_glossary=payload["custom_glossary"]
                        )
                        
                        # Move to POSTPROCESSING
                        segment.status = "POSTPROCESSING"
                        await session.commit()

                        # Move to QUALITY_CHECK
                        segment.status = "QUALITY_CHECK"
                        await session.commit()

                        # Save success output
                        segment.translated_text = res["final_text"]
                        segment.status = "COMPLETED"
                        segment.confidence = res["tm_confidence"]
                        
                        # Increment batch processed stats
                        batch_res = await session.execute(
                            select(models.TranslationBatch).where(models.TranslationBatch.id == batch_uuid)
                        )
                        batch = batch_res.scalars().first()
                        if batch:
                            batch.processed_segments += 1
                            if batch.processed_segments + batch.failed_segments == batch.total_segments:
                                batch.status = "COMPLETED"
                                
                        await session.commit()

                    except Exception as err:
                        # Retry policy or DLQ redirection
                        payload["retries_left"] -= 1
                        if payload["retries_left"] > 0:
                            # Re-enqueue and set back to QUEUED
                            segment.status = "QUEUED"
                            await session.commit()
                            await self.queue.put((priority_val, payload))
                        else:
                            # Redirection to Dead Letter Queue (DLQ)
                            segment.status = "FAILED"
                            segment.translated_text = f"[DLQ_REJECTED] Translation failed: {str(err)}"
                            
                            batch_res = await session.execute(
                                select(models.TranslationBatch).where(models.TranslationBatch.id == batch_uuid)
                            )
                            batch = batch_res.scalars().first()
                            if batch:
                                batch.failed_segments += 1
                                if batch.processed_segments + batch.failed_segments == batch.total_segments:
                                    batch.status = "FAILED"
                            await session.commit()

                self.queue.task_done()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Worker {worker_id} error processing queue segment task: {str(e)}")
                await asyncio.sleep(1)

# Global instances wrapper
translation_worker = PriorityQueueWorker()
