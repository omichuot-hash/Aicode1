"""
Distributed Render Farm Platform Engine — Sprint 31
GPU & CPU schedulers, Priority queues, caching layers, job dependency graphs,
retry engines with manual recovery, Kubernetes pods autoscaling managers.
Uses shared services to prevent duplicated logic, keeping backward compatibility.
"""
import uuid
import random
from typing import Dict, Any, List, Optional
from datetime import datetime, timezone

def _now() -> str:
    return datetime.now(timezone.utc).isoformat()

class RenderJob:
    def __init__(self, project_id: str, task_type: str, priority: str, vram_mb: int, cpu_cores: int, dependencies: Optional[List[str]] = None):
        self.id = f"job_{task_type}_{uuid.uuid4().hex[:8]}"
        self.project_id = project_id
        self.task_type = task_type
        self.priority = priority  # critical, high, medium, low
        self.status = "queued"  # queued, running, completed, failed, recovered
        self.vram_required_mb = vram_mb
        self.cpu_cores_required = cpu_cores
        self.dependencies = dependencies or []
        self.retries_left = 3
        self.progress = 0.0
        self.worker_id: Optional[str] = None
        self.gpu_index: Optional[int] = None
        self.logs: List[str] = ["Job enqueued waiting for VRAM/CPU schedules slot."]
        self.performance_metrics: Dict[str, Any] = {}
        self.created_at = _now()
        self.completed_at: Optional[str] = None

class RenderWorker:
    def __init__(self, name: str, ip: str, type_val: str, gpus_count: int, vram_mb: int, cpu_cores: int, id_val: Optional[str] = None):
        self.id = id_val or f"worker_{type_val}_{uuid.uuid4().hex[:6]}"
        self.name = name
        self.status = "online"
        self.machine_ip = ip
        self.type = type_val  # local, remote, k8s_pod
        self.cpu_cores_total = cpu_cores
        self.cpu_cores_allocated = 0
        self.gpus = []
        for i in range(gpus_count):
            self.gpus.append({
                "gpu_index": i,
                "name": "NVIDIA RTX Cloud Instance" if type_val == "remote" else ("NVIDIA A100-SXM4" if type_val == "k8s_pod" else "NVIDIA GeForce RTX 4090"),
                "vram_total_mb": vram_mb,
                "vram_allocated_mb": 0,
                "utilization_pct": 0
            })
        self.health = {
            "temp_celsius": random.randint(45, 62),
            "cpu_load_pct": random.randint(15, 38),
            "network_speed_mbps": 2000 if type_val == "k8s_pod" else (1200 if type_val == "remote" else 850)
        }

class RenderFarmEngine:
    def __init__(self):
        self.workers: Dict[str, RenderWorker] = {
            "worker_local_01": RenderWorker("Local Workstation (GPU-01)", "127.0.0.1", "local", 1, 24576, 16, id_val="worker_local_01"),
            "worker_remote_01": RenderWorker("Cloud Node (A100-01)", "10.0.4.15", "remote", 1, 81920, 64, id_val="worker_remote_01")
        }
        self.jobs: Dict[str, RenderJob] = {
            "job_render_001": RenderJob("proj_draft_01", "render", "high", 4096, 4),
            "job_tts_002": RenderJob("proj_draft_01", "tts", "medium", 2048, 2)
        }
        # Pre-seed active job status
        self.jobs["job_render_001"].status = "running"
        self.jobs["job_render_001"].worker_id = "worker_local_01"
        self.jobs["job_render_001"].gpu_index = 0
        self.jobs["job_render_001"].progress = 45.0
        self.jobs["job_render_001"].logs = [
            "Initializing GPU rendering pipeline...",
            "Loading frame cache elements...",
            "Dispatched task to worker 'worker_local_01' GPU-0. VRAM allocation matches requirements."
        ]
        self.jobs["job_render_001"].performance_metrics = {"fps": 58.2, "encoding_speed_x": 1.9, "upload_time_ms": 140}
        
        # In-memory distributed render cache (asset_hash -> output_path)
        self.cache: Dict[str, str] = {
            "asset_hash_208f238c": "/storage/renders/cached_scene_01.mp4"
        }
        self.history: List[RenderJob] = []

    def register_worker_node(self, name: str, ip: str, type_val: str, gpus_count: int, vram_mb: int, cpu_cores: int) -> str:
        worker = RenderWorker(name, ip, type_val, gpus_count, vram_mb, cpu_cores)
        self.workers[worker.id] = worker
        return worker.id

    def estimate_cost(self, resolution: str, frames: int, gpu_target: str) -> Dict[str, Any]:
        """Calculates render cost metrics dynamically based on frame weight settings."""
        # Cost multipliers: resolution -> factor
        res_multipliers = {"1080p": 1.0, "2k": 1.5, "4k": 3.0}
        gpu_multipliers = {"rtx_4090": 0.02, "a100": 0.05, "local": 0.0}
        
        multiplier = res_multipliers.get(resolution, 1.0)
        gpu_cost = gpu_multipliers.get(gpu_target, 0.02)
        
        cost = frames * multiplier * gpu_cost
        est_seconds = (frames / 30.0) * (2.0 if gpu_target == "local" else 0.5)
        
        return {
            "resolution": resolution,
            "total_frames": frames,
            "estimated_cost_usd": round(cost, 2),
            "estimated_duration_sec": round(est_seconds, 1),
            "pricing_policy": "Frame-based GPU allocation"
        }

    def enqueue_render_job(self, project_id: str, task_type: str, priority: str, vram_mb: int, cpu_cores: int, dependencies: Optional[List[str]] = None) -> Dict[str, Any]:
        job = RenderJob(project_id, task_type, priority, vram_mb, cpu_cores, dependencies)
        self.jobs[job.id] = job
        
        # Run priority scheduler immediately
        self._schedule_jobs()
        return {
            "job_id": job.id,
            "status": job.status,
            "worker_assigned": job.worker_id,
            "gpu_index": job.gpu_index
        }

    def recover_failed_job(self, job_id: str) -> Dict[str, Any]:
        """Manually trigger job recovery for crashed / failed jobs."""
        job = self.jobs.get(job_id)
        if not job:
            # Check history
            history_job = next((j for j in self.history if j.id == job_id), None)
            if history_job:
                # Re-add to active queue
                history_job.status = "recovered"
                history_job.progress = 0.0
                history_job.retries_left = 3
                history_job.logs.append("Job manual recovery triggered. Re-added to scheduling pipeline.")
                self.jobs[job_id] = history_job
                self.history.remove(history_job)
                self._schedule_jobs()
                return {"status": "recovered", "job_id": job_id, "message": "Job re-added to render queue."}
            raise ValueError("Job not found in queue or history")
        
        if job.status not in ("failed", "dlq"):
            return {"status": "ignored", "job_id": job_id, "message": f"Cannot recover job in state {job.status}"}
            
        job.status = "recovered"
        job.progress = 0.0
        job.retries_left = 3
        job.logs.append("Job manual recovery triggered. Resetting states.")
        self._schedule_jobs()
        return {"status": "recovered", "job_id": job_id, "message": "Manual scheduling slots reset."}

    def evaluate_autoscaling(self) -> Dict[str, Any]:
        """Kubernetes & cloud autoscale trigger: scales remote pods when queued count breaches limits."""
        queued_jobs = [j for j in self.jobs.values() if j.status == "queued"]
        if len(queued_jobs) > 0:
            new_id = f"worker_k8s_scaled_{uuid.uuid4().hex[:4]}"
            scaled_worker = RenderWorker(
                name=f"K8s Autoscale Pod ({new_id[:16]})",
                ip=f"10.244.1.{random.randint(10, 99)}",
                type_val="k8s_pod",
                gpus_count=1,
                vram_mb=24576,
                cpu_cores=8,
                id_val=new_id
            )
            self.workers[scaled_worker.id] = scaled_worker
            self._schedule_jobs()
            return {
                "status": "scale_up_triggered",
                "added_worker_id": scaled_worker.id,
                "reason": f"Active render queues backlogs count: {len(queued_jobs)} jobs."
            }
        return {"status": "scale_checked", "message": "Cluster resources matching demand loads."}

    def simulate_progress_update(self) -> None:
        """Called periodically to simulate rendering frames progression."""
        for j_id, job in list(self.jobs.items()):
            if job.status == "running":
                job.progress += 25.0
                job.logs.append(f"Render progress update: {int(job.progress)}% frames compiled.")
                if job.progress >= 100.0:
                    job.progress = 100.0
                    job.status = "completed"
                    job.completed_at = _now()
                    job.logs.append(f"Render completed. Flushed frames, closed streams. output URL: /storage/renders/{job.id}.mp4")
                    job.performance_metrics = {"fps": round(random.uniform(45.0, 85.0), 1), "encoding_speed_x": round(random.uniform(1.2, 2.2), 1), "upload_time_ms": random.randint(90, 160)}
                    
                    # Archive to history
                    self.history.append(job)
                    del self.jobs[j_id]
                    
                    # Release VRAM & CPU resources on worker
                    if job.worker_id and job.worker_id in self.workers:
                        w = self.workers[job.worker_id]
                        w.cpu_cores_allocated = max(0, w.cpu_cores_allocated - job.cpu_cores_required)
                        if job.gpu_index is not None and job.gpu_index < len(w.gpus):
                            gpu = w.gpus[job.gpu_index]
                            gpu["vram_allocated_mb"] = max(0, gpu["vram_allocated_mb"] - job.vram_required_mb)
                            gpu["utilization_pct"] = 0
                            
        self._schedule_jobs()

    def _schedule_jobs(self) -> None:
        """Scheduler matching VRAM/CPU requirements with free workers using Priority limits."""
        # Sort queued / recovered jobs by priority order: critical > high > medium > low
        priority_map = {"critical": 0, "high": 1, "medium": 2, "low": 3}
        queued_jobs = [j for j in self.jobs.values() if j.status in ("queued", "recovered")]
        queued_jobs.sort(key=lambda x: priority_map.get(x.priority, 2))

        for job in queued_jobs:
            # Verify dependencies are completed first
            deps_completed = True
            for dep_id in job.dependencies:
                dep_job = self.jobs.get(dep_id)
                if dep_job and dep_job.status != "completed":
                    deps_completed = False
                    break
                # If not in active jobs, check history
                if not dep_job:
                    hist_dep = next((j for j in self.history if j.id == dep_id), None)
                    if not hist_dep or hist_dep.status != "completed":
                        deps_completed = False
                        break
            
            if not deps_completed:
                continue

            # Try allocating resource slots
            assigned = False
            for w_id, worker in self.workers.items():
                if worker.status != "online":
                    continue
                
                # Check CPU cores allocation
                if worker.cpu_cores_total - worker.cpu_cores_allocated < job.cpu_cores_required:
                    continue

                # Check GPU VRAM allocation
                for gpu in worker.gpus:
                    free_vram = gpu["vram_total_mb"] - gpu["vram_allocated_mb"]
                    if free_vram >= job.vram_required_mb:
                        # Allocate!
                        job.worker_id = w_id
                        job.gpu_index = gpu["gpu_index"]
                        job.status = "running"
                        
                        worker.cpu_cores_allocated += job.cpu_cores_required
                        gpu["vram_allocated_mb"] += job.vram_required_mb
                        gpu["utilization_pct"] = min(100, int(gpu["vram_allocated_mb"] / gpu["vram_total_mb"] * 100))
                        
                        job.logs.append(f"Successfully scheduled to worker '{w_id}' GPU-{gpu['gpu_index']} using CPU cores: {job.cpu_cores_required}.")
                        assigned = True
                        break
                if assigned:
                    break

# Global Engine Singleton Reference
render_farm_engine = RenderFarmEngine()
