"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface GPU {
  name: string;
  vram_total_mb: number;
  vram_allocated_mb: number;
  utilization_pct: number;
}

interface HealthInfo {
  temp_celsius: number;
  cpu_load_pct: number;
  network_speed_mbps: number;
}

interface Worker {
  id: string;
  name: string;
  status: string;
  machine_ip: string;
  type: string;
  cpu_cores_total: number;
  cpu_cores_allocated: number;
  gpus: GPU[];
  health: HealthInfo;
}

interface Job {
  id: string;
  project_id: string;
  task_type: string;
  priority: string;
  status: string;
  worker_id: string | null;
  gpu_index: number | null;
  vram_required_mb: number;
  cpu_cores_required: number;
  dependencies: string[];
  retries_left: number;
  progress: number;
  logs: string[];
  performance_metrics: {
    fps?: number;
    encoding_speed_x?: number;
    upload_time_ms?: number;
  };
  created_at: string;
}

interface HistoryJob {
  id: string;
  project_id: string;
  task_type: string;
  priority: string;
  status: string;
  progress: number;
  created_at: string;
  completed_at: string;
  performance_metrics: {
    fps?: number;
    encoding_speed_x?: number;
    upload_time_ms?: number;
  };
  logs?: string[];
}

interface PerformanceMetrics {
  avg_encoding_speed_x: number;
  avg_fps: number;
  vram_efficiency_pct: number;
  cache_hit_rate_pct: number;
}

interface AutoScaling {
  active_instances: number;
  queued_jobs_backlog: number;
  scaling_policy: string;
}

interface MetricsData {
  performance: PerformanceMetrics;
  auto_scaling: AutoScaling;
}

interface RenderFarmPanelProps {
  projectId: string;
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const RenderFarmPanel: React.FC<RenderFarmPanelProps> = ({
  projectId,
  onLogMessage,
  onError,
}) => {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [history, setHistory] = useState<HistoryJob[]>([]);
  const [metrics, setMetrics] = useState<MetricsData | null>(null);

  // Modals / forms states
  const [selectedJobIdForLogs, setSelectedJobIdForLogs] = useState<string | null>(null);
  
  // Register worker form
  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [newWorkerName, setNewWorkerName] = useState<string>("Kubernetes Node (A100)");
  const [newMachineIp, setNewMachineIp] = useState<string>("10.244.2.14");
  const [newType, setNewType] = useState<string>("k8s_pod");
  const [gpusCount, setGpusCount] = useState<number>(1);
  const [vramPerGpu, setVramPerGpu] = useState<number>(81920);
  const [cpuCores, setCpuCores] = useState<number>(32);

  // Cost estimator form
  const [estResolution, setEstResolution] = useState<string>("1080p");
  const [estFrames, setEstFrames] = useState<number>(300);
  const [estGpu, setEstGpu] = useState<string>("rtx_4090");
  const [costResult, setCostResult] = useState<any>(null);

  // Enqueue Form
  const [jobTaskType, setJobTaskType] = useState<string>("render");
  const [jobPriority, setJobPriority] = useState<string>("medium");
  const [jobVram, setJobVram] = useState<number>(4096);
  const [jobCpu, setJobCpu] = useState<number>(4);
  const [jobDeps, setJobDeps] = useState<string>("");

  useEffect(() => {
    fetchClusterData();
    const interval = setInterval(fetchClusterData, 2000);
    return () => clearInterval(interval);
  }, []);

  const fetchClusterData = async () => {
    try {
      const [resW, resJ, resM, resH] = await Promise.all([
        api.get("/render-farm/workers"),
        api.get("/render-farm/queue"),
        api.get("/render-farm/metrics"),
        api.get("/render-farm/history")
      ]);
      setWorkers(resW.data.workers);
      setJobs(resJ.data.queue);
      setMetrics(resM.data);
      setHistory(resH.data.history);
    } catch (err) {
      // Non-blocking
    }
  };

  const handleRegisterWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/render-farm/workers", {
        name: newWorkerName,
        machine_ip: newMachineIp,
        type: newType,
        gpus_count: gpusCount,
        vram_per_gpu_mb: vramPerGpu,
        cpu_cores: cpuCores
      });
      onLogMessage(`Worker node '${newWorkerName}' registered successfully.`);
      setIsRegistering(false);
      fetchClusterData();
    } catch (err) {
      onError("Failed to register cluster worker node.");
    }
  };

  const handleEnqueueJob = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const depList = jobDeps.split(",").map(d => d.trim()).filter(Boolean);
      const res = await api.post("/render-farm/queue", {
        project_id: projectId || "proj_mock_00",
        task_type: jobTaskType,
        priority: jobPriority,
        vram_required_mb: jobVram,
        cpu_cores_required: jobCpu,
        dependencies: depList
      });
      onLogMessage(`Enqueued job: ${res.data.job_id}. Worker assigned: ${res.data.assigned_worker || "None (Queued)"}`);
      setJobDeps("");
      fetchClusterData();
    } catch (err) {
      onError("Failed to enqueue job.");
    }
  };

  const handleClearCache = async () => {
    try {
      await api.post("/render-farm/queue/clear-cache");
      onLogMessage("Distributed render cache cleared.");
      fetchClusterData();
    } catch (err) {
      onError("Failed to clear cache.");
    }
  };

  const handleManualScale = async () => {
    try {
      const res = await api.post("/render-farm/queue/auto-scale");
      if (res.data.status === "scale_up_triggered") {
        onLogMessage(`Autoscale Up: Spawned node ${res.data.added_worker_id}`);
      } else {
        onLogMessage("Autoscale check completed. Resources match load.");
      }
      fetchClusterData();
    } catch (err) {
      onError("Failed to trigger scale up checks.");
    }
  };

  const handleEstimateCost = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post("/render-farm/queue/estimate-cost", {
        resolution: estResolution,
        frames: estFrames,
        gpu_target: estGpu
      });
      setCostResult(res.data);
    } catch (err) {
      onError("Failed to calculate cost estimates.");
    }
  };

  const handleRecoverJob = async (jobId: string) => {
    try {
      await api.post(`/render-farm/queue/${jobId}/recover`);
      onLogMessage(`Job manual recovery triggered for ID ${jobId}`);
      setSelectedJobIdForLogs(null);
      fetchClusterData();
    } catch (err) {
      onError("Failed to recover job.");
    }
  };

  const selectedJob = jobs.find(j => j.id === selectedJobIdForLogs);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "25px" }} className="animate-fade-in">
      
      {/* SECTION 1: Performance metrics cards */}
      {metrics && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "20px" }}>
          <div className="glass-panel" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Average FPS Rate</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", color: "var(--accent-primary)", marginTop: "4px" }}>
              {metrics.performance.avg_fps} FPS
            </div>
          </div>
          <div className="glass-panel" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Avg Encoding Speed</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", color: "#10b981", marginTop: "4px" }}>
              {metrics.performance.avg_encoding_speed_x}x Speed
            </div>
          </div>
          <div className="glass-panel" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>VRAM Allocation Efficiency</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", marginTop: "4px" }}>
              {metrics.performance.vram_efficiency_pct}%
            </div>
          </div>
          <div className="glass-panel" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Render Cache Hit Rate</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", marginTop: "4px" }}>
              {metrics.performance.cache_hit_rate_pct}%
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: Control Toolbar */}
      <div className="glass-panel" style={{ padding: "16px", display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(255,255,255,0.01)" }}>
        <div style={{ display: "flex", gap: "10px" }}>
          <button onClick={() => setIsRegistering(true)} className="glass-btn" style={{ fontSize: "12px" }}>
            + Register Worker Node
          </button>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          {metrics && (
            <div style={{ fontSize: "12px", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "10px", marginRight: "10px" }}>
              <span>Total Workers: <strong>{metrics.auto_scaling.active_instances}</strong></span>
              <span>Queued Backlog: <strong>{metrics.auto_scaling.queued_jobs_backlog}</strong></span>
            </div>
          )}
          <button onClick={handleManualScale} className="glass-btn glass-btn-secondary" style={{ fontSize: "12px" }}>
            ⚙ Simulate Kubernetes Scale
          </button>
          <button onClick={handleClearCache} className="glass-btn glass-btn-secondary" style={{ fontSize: "12px", color: "var(--accent-error)" }}>
            Clear Cache
          </button>
        </div>
      </div>

      {/* SECTION 3: Main dashboard split */}
      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "25px" }}>
        
        {/* Left Hand: Workers Matrix & Cost Estimator */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <h3 style={{ fontSize: "15px", fontWeight: "700" }}>Cluster Workers Matrix</h3>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
            {workers.map(w => (
              <div key={w.id} className="glass-panel" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px", background: "rgba(255,255,255,0.01)" }}>
                
                {/* Header */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <h4 style={{ fontSize: "14px", fontWeight: "bold" }}>{w.name}</h4>
                    <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>{w.machine_ip} | {w.type.toUpperCase()}</span>
                  </div>
                  <span style={{ fontSize: "9px", padding: "2px 6px", borderRadius: "4px", background: "rgba(16,185,129,0.15)", border: "1px solid #10b981", color: "#10b981", fontWeight: "bold" }}>
                    {w.status.toUpperCase()}
                  </span>
                </div>

                {/* Diagnostics */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px", fontSize: "10px", background: "rgba(0,0,0,0.2)", padding: "8px", borderRadius: "4px" }}>
                  <div>
                    <span style={{ color: "var(--text-muted)" }}>Temp</span>
                    <div style={{ fontWeight: "bold", color: w.health.temp_celsius > 65 ? "var(--accent-error)" : "var(--text-secondary)" }}>{w.health.temp_celsius}°C</div>
                  </div>
                  <div>
                    <span style={{ color: "var(--text-muted)" }}>CPU Load</span>
                    <div style={{ fontWeight: "bold" }}>{w.health.cpu_load_pct}%</div>
                  </div>
                  <div>
                    <span style={{ color: "var(--text-muted)" }}>Cores Allocated</span>
                    <div style={{ fontWeight: "bold" }}>{w.cpu_cores_allocated} / {w.cpu_cores_total}</div>
                  </div>
                </div>

                {/* GPU VRAM usage stats */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {w.gpus.map((gpu, gi) => (
                    <div key={gi} style={{ fontSize: "11px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px", color: "var(--text-secondary)" }}>
                        <span>📼 GPU {gi}: {gpu.name.slice(0, 16)}...</span>
                        <span>{gpu.vram_allocated_mb} / {gpu.vram_total_mb} MB ({gpu.utilization_pct}%)</span>
                      </div>
                      <div style={{ height: "6px", background: "rgba(255,255,255,0.05)", borderRadius: "3px", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${gpu.utilization_pct}%`, background: "var(--accent-primary)" }} />
                      </div>
                    </div>
                  ))}
                </div>

              </div>
            ))}
          </div>

          {/* Cost Estimator Section */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "700" }}>Render Cost Estimator</h3>
            <form onSubmit={handleEstimateCost} style={{ display: "flex", gap: "10px", alignItems: "flex-end" }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Resolution</label>
                <select className="glass-input" value={estResolution} onChange={e => setEstResolution(e.target.value)} style={{ background: "#1a1a24", padding: "6px" }}>
                  <option value="1080p">1080p FHD</option>
                  <option value="2k">2K QuadHD</option>
                  <option value="4k">4K UHD</option>
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Frames Count</label>
                <input type="number" className="glass-input" value={estFrames} onChange={e => setEstFrames(parseInt(e.target.value) || 300)} style={{ padding: "6px" }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Target GPU</label>
                <select className="glass-input" value={estGpu} onChange={e => setEstGpu(e.target.value)} style={{ background: "#1a1a24", padding: "6px" }}>
                  <option value="rtx_4090">NVIDIA RTX 4090</option>
                  <option value="a100">NVIDIA A100 Cloud</option>
                  <option value="local">Local CPU/GPU</option>
                </select>
              </div>
              <button type="submit" className="glass-btn" style={{ padding: "7px 14px", fontSize: "12px" }}>
                Calculate
              </button>
            </form>

            {costResult && (
              <div style={{ fontSize: "12px", background: "rgba(255,255,255,0.02)", padding: "10px", borderRadius: "6px", display: "flex", justifyContent: "space-between" }}>
                <span>Budget Estimate: <strong style={{ color: "#10b981" }}>${costResult.estimated_cost_usd} USD</strong></span>
                <span>Time Estimate: <strong>{costResult.estimated_duration_sec}s</strong></span>
                <span style={{ color: "var(--text-muted)" }}>{costResult.pricing_policy}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Hand: Render Jobs Queue & History */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          
          {/* Dispatcher Job enqueuer form */}
          <div className="glass-panel" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "700", marginBottom: "12px" }}>⚡ Submit Render Job</h3>
            <form onSubmit={handleEnqueueJob} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Task Type</label>
                <select className="glass-input" value={jobTaskType} onChange={e => setJobTaskType(e.target.value)} style={{ background: "#1a1a24", padding: "6px" }}>
                  <option value="render">Video Render</option>
                  <option value="tts">Voice Clone TTS</option>
                  <option value="diffusion">Storyboard Diffusion</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Priority</label>
                <select className="glass-input" value={jobPriority} onChange={e => setJobPriority(e.target.value)} style={{ background: "#1a1a24", padding: "6px" }}>
                  <option value="critical">🔥 Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>VRAM Needed (MB)</label>
                <input type="number" className="glass-input" value={jobVram} onChange={e => setJobVram(parseInt(e.target.value) || 4096)} style={{ padding: "6px" }} />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>CPU Cores Needed</label>
                <input type="number" className="glass-input" value={jobCpu} onChange={e => setJobCpu(parseInt(e.target.value) || 4)} style={{ padding: "6px" }} />
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Dependencies (comma-separated Job IDs)</label>
                <input type="text" className="glass-input" placeholder="e.g. job_render_01a, job_tts_02b" value={jobDeps} onChange={e => setJobDeps(e.target.value)} style={{ padding: "6px" }} />
              </div>
              <button type="submit" className="glass-btn" style={{ gridColumn: "span 2", padding: "8px", marginTop: "4px" }}>
                Enqueue Distributed Task
              </button>
            </form>
          </div>

          {/* Active Queue Table */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "700" }}>Distributed Jobs Queue</h3>

            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                  <th style={{ padding: "6px" }}>Job ID</th>
                  <th style={{ padding: "6px" }}>Task</th>
                  <th style={{ padding: "6px" }}>Priority</th>
                  <th style={{ padding: "6px" }}>Worker Node</th>
                  <th style={{ padding: "6px" }}>Progress</th>
                  <th style={{ padding: "6px", textAlign: "right" }}>Logs</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map(j => {
                  let statusColor = "var(--text-muted)";
                  if (j.status === "running") statusColor = "var(--accent-primary)";
                  if (j.status === "completed") statusColor = "#10b981";
                  if (j.status === "failed" || j.status === "dlq") statusColor = "var(--accent-error)";

                  return (
                    <tr key={j.id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                      <td style={{ padding: "6px", fontFamily: "monospace" }}>{j.id.slice(0, 10)}...</td>
                      <td style={{ padding: "6px", textTransform: "uppercase" }}>{j.task_type}</td>
                      <td style={{ padding: "6px" }}>
                        <span className={`badge ${j.priority === "high" || j.priority === "critical" ? "badge-error" : "badge-success"}`} style={{ fontSize: "8px", padding: "1px 4px" }}>
                          {j.priority.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ padding: "6px", color: "var(--text-secondary)" }}>
                        {j.worker_id ? j.worker_id.slice(7, 18) : "Pending"}
                      </td>
                      <td style={{ padding: "6px", fontWeight: "bold", color: statusColor }}>
                        {j.status === "running" ? `${j.progress}%` : j.status.toUpperCase()}
                      </td>
                      <td style={{ padding: "6px", textAlign: "right" }}>
                        <button onClick={() => setSelectedJobIdForLogs(j.id)} className="glass-btn glass-btn-secondary" style={{ fontSize: "8px", padding: "2px 5px" }}>
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {jobs.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ padding: "16px", textAlign: "center", color: "var(--text-muted)" }}>
                      No active rendering tasks in queue.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* History list */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "700" }}>Render Farm Archives</h3>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                  <th style={{ padding: "6px" }}>Archived ID</th>
                  <th style={{ padding: "6px" }}>Task</th>
                  <th style={{ padding: "6px" }}>Finished</th>
                  <th style={{ padding: "6px", textAlign: "right" }}>Logs</th>
                </tr>
              </thead>
              <tbody>
                {history.map(hj => (
                  <tr key={hj.id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                    <td style={{ padding: "6px", fontFamily: "monospace" }}>{hj.id.slice(0, 10)}...</td>
                    <td style={{ padding: "6px", textTransform: "uppercase" }}>{hj.task_type}</td>
                    <td style={{ padding: "6px", color: "#10b981" }}>{hj.status.toUpperCase()}</td>
                    <td style={{ padding: "6px", textAlign: "right" }}>
                      <button onClick={() => setSelectedJobIdForLogs(hj.id)} className="glass-btn glass-btn-secondary" style={{ fontSize: "8px", padding: "2px 5px" }}>
                        View
                      </button>
                    </td>
                  </tr>
                ))}
                {history.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ padding: "16px", textAlign: "center", color: "var(--text-muted)" }}>
                      No archived jobs.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

        </div>

      </div>

      {/* MODAL: Register worker form */}
      {isRegistering && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100, display: "flex", justifyContent: "center", alignItems: "center" }}>
          <form onSubmit={handleRegisterWorker} className="glass-panel" style={{ padding: "25px", maxWidth: "400px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Register Worker Node</h3>
            
            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Worker Name</label>
              <input type="text" className="glass-input" value={newWorkerName} onChange={e => setNewWorkerName(e.target.value)} required />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>IP Address / Endpoint</label>
              <input type="text" className="glass-input" value={newMachineIp} onChange={e => setNewMachineIp(e.target.value)} required />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Node Type</label>
                <select className="glass-input" value={newType} onChange={e => setNewType(e.target.value)} style={{ background: "#1a1a24" }}>
                  <option value="local">Local Node</option>
                  <option value="remote">Cloud VM</option>
                  <option value="k8s_pod">Kubernetes Pod</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>CPU Cores</label>
                <input type="number" min="1" className="glass-input" value={cpuCores} onChange={e => setCpuCores(parseInt(e.target.value) || 8)} required />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>GPUs count</label>
                <input type="number" min="0" max="8" className="glass-input" value={gpusCount} onChange={e => setGpusCount(parseInt(e.target.value) || 0)} required />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>VRAM per GPU (MB)</label>
                <input type="number" min="0" className="glass-input" value={vramPerGpu} onChange={e => setVramPerGpu(parseInt(e.target.value) || 0)} required />
              </div>
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
              <button type="submit" className="glass-btn" style={{ flex: 1 }}>Register Node</button>
              <button type="button" onClick={() => setIsRegistering(false)} className="glass-btn glass-btn-secondary" style={{ flex: 1 }}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: View logs & Manual recovery */}
      {selectedJobIdForLogs && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100, display: "flex", justifyContent: "center", alignItems: "center" }}>
          {(() => {
            // Find in active jobs or archived history
            const activeJob = jobs.find(j => j.id === selectedJobIdForLogs);
            const historyJob = history.find(j => j.id === selectedJobIdForLogs);
            const targetJob = activeJob || historyJob;

            if (!targetJob) return null;

            return (
              <div className="glass-panel" style={{ padding: "25px", width: "450px", display: "flex", flexDirection: "column", gap: "15px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h3 style={{ fontSize: "15px", fontWeight: "700" }}>Logs for Job: {targetJob.id.slice(0, 14)}...</h3>
                  <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "4px", background: "rgba(255,255,255,0.05)" }}>
                    Status: {targetJob.status.toUpperCase()}
                  </span>
                </div>
                
                <div style={{ background: "#050508", padding: "12px", border: "1px solid var(--glass-border)", borderRadius: "6px", fontFamily: "monospace", fontSize: "11px", minHeight: "150px", maxHeight: "250px", overflowY: "auto", color: "#a9b1d6" }}>
                  {(targetJob.logs || ["No logs for this job."]).map((log, idx) => (
                    <div key={idx} style={{ marginBottom: "4px" }}>{log}</div>
                  ))}
                </div>

                {targetJob.performance_metrics?.fps && (
                  <div style={{ fontSize: "11px", background: "rgba(255,255,255,0.02)", padding: "10px", borderRadius: "4px" }}>
                    <strong>Performance Rates:</strong><br/>
                    - Render Speed: {targetJob.performance_metrics.fps} fps<br/>
                    - Encoding Speed: {targetJob.performance_metrics.encoding_speed_x}x real-time<br/>
                    - Upload Latency: {targetJob.performance_metrics.upload_time_ms} ms
                  </div>
                )}

                <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "10px" }}>
                  {(targetJob.status === "failed" || targetJob.status === "dlq" || targetJob.status === "recovered") && (
                    <button onClick={() => handleRecoverJob(targetJob.id)} className="glass-btn" style={{ background: "#10b981", color: "#fff", border: "1px solid #10b981" }}>
                      🔧 Trigger Manual Job Recovery
                    </button>
                  )}
                  <button onClick={() => setSelectedJobIdForLogs(null)} className="glass-btn glass-btn-secondary">
                    Close
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

    </div>
  );
};
