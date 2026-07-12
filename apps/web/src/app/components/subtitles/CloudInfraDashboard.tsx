"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface NodeHealth {
  name: string;
  role: string;
  health: string;
}

interface PGCluster {
  status: string;
  nodes: NodeHealth[];
}

interface RedisCluster {
  status: string;
  shards_count: number;
  connected_clients: number;
}

interface S3Storage {
  status: string;
  provider: string;
  bucket_name: string;
  total_objects: number;
  total_size_bytes: number;
}

interface CDNCaching {
  status: string;
  provider: string;
  cache_hit_rate_pct: number;
  bandwidth_saved_gb: number;
}

interface Probes {
  liveness: string;
  readiness: string;
}

interface Scaling {
  current_replicas: number;
  min_replicas: number;
  max_replicas: number;
}

interface Backups {
  last_backup_timestamp: string;
  history_files: string[];
}

interface ClusterStatus {
  postgres_cluster: PGCluster;
  redis_cluster: RedisCluster;
  object_storage_s3: S3Storage;
  cdn_caching: CDNCaching;
  health_probes: Probes;
  horizontal_scaling: Scaling;
  backups: Backups;
}

interface AuditLog {
  timestamp: string;
  actor: string;
  action: string;
  ip_address: string;
}

interface DeploymentInfo {
  strategy: string;
  canary_weight: number;
  active_color: string;
}

interface LokiLog {
  timestamp: string;
  level: string;
  message: string;
}

interface OtelSpan {
  trace_id: string;
  span_id: string;
  name: string;
  duration_ms: number;
  status: string;
}

interface ErrorAlert {
  id: string;
  timestamp: string;
  exception: string;
  message: string;
  service: string;
}

interface CloudInfraDashboardProps {
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const CloudInfraDashboard: React.FC<CloudInfraDashboardProps> = ({
  onLogMessage,
  onError,
}) => {
  const [activeTab, setActiveTab] = useState<"infra" | "operations">("infra");
  
  const [statusData, setStatusData] = useState<ClusterStatus | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Monitoring States
  const [deployment, setDeployment] = useState<DeploymentInfo | null>(null);
  const [lokiLogs, setLokiLogs] = useState<LokiLog[]>([]);
  const [otelSpans, setOtelSpans] = useState<OtelSpan[]>([]);
  const [errorsAlerts, setErrorsAlerts] = useState<ErrorAlert[]>([]);
  const [syntheticMessage, setSyntheticMessage] = useState<string>("Test notification exception.");

  // Scaling form
  const [targetReplicas, setTargetReplicas] = useState<number>(3);

  // Register worker form
  const [isRegisteringWorker, setIsRegisteringWorker] = useState<boolean>(false);
  const [newHost, setNewHost] = useState<string>("gpu-worker-us-west-2.internal");
  const [newGpuModel, setNewGpuModel] = useState<string>("NVIDIA H100 Tensor Core");
  const [newVram, setNewVram] = useState<number>(80);

  useEffect(() => {
    fetchClusterStatus();
    const interval = setInterval(fetchClusterStatus, 3000);
    return () => clearInterval(interval);
  }, []);

  const fetchClusterStatus = async () => {
    try {
      const [resStatus, resLogs, resDeploy, resLoki, resOtel, resErrors] = await Promise.all([
        api.get("/cloud-infra/status"),
        api.get("/cloud-infra/audit-logs"),
        api.get("/cloud-infra/deployments"),
        api.get("/monitoring/loki/logs"),
        api.get("/monitoring/opentelemetry/traces"),
        api.get("/monitoring/errors")
      ]);
      setStatusData(resStatus.data);
      setTargetReplicas(resStatus.data.horizontal_scaling.current_replicas);
      setAuditLogs(resLogs.data.logs);
      setDeployment(resDeploy.data);
      setLokiLogs(resLoki.data.logs);
      setOtelSpans(resOtel.data.spans);
      setErrorsAlerts(resErrors.data.errors);
    } catch (err) {
      // Non-blocking telemetry
    }
  };

  const handleApplyScaling = async () => {
    try {
      const res = await api.post("/cloud-infra/scale", {
        replicas: targetReplicas
      });
      onLogMessage(`Cluster deployments scaled successfully to ${res.data.new_replicas} pod replicas.`);
      fetchClusterStatus();
    } catch (err) {
      onError("Failed to apply horizontal scaling pods configuration.");
    }
  };

  const handleRegisterWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post("/cloud-infra/workers/register", {
        host: newHost,
        gpu_model: newGpuModel,
        vram_gb: newVram
      });
      onLogMessage(`Registered worker ID: ${res.data.worker_id} into GPU cluster pool.`);
      setIsRegisteringWorker(false);
      fetchClusterStatus();
    } catch (err) {
      onError("GPU worker registry registration pipeline failed.");
    }
  };

  const handleTriggerBackup = async () => {
    try {
      const res = await api.post("/cloud-infra/backups");
      onLogMessage(`Manual database backup completed. Filename: ${res.data.backup_file}`);
      fetchClusterStatus();
    } catch (err) {
      onError("Manual backup trigger failed.");
    }
  };

  const handleTriggerRestore = async () => {
    try {
      const res = await api.post("/cloud-infra/restore");
      onLogMessage(`Disaster Recovery: Cluster rollbacked successfully to snapshot ${res.data.restored_from}.`);
      fetchClusterStatus();
    } catch (err) {
      onError("Disaster recovery rollback failed.");
    }
  };

  // Deployments
  const handleUpdateCanaryWeight = async (weight: number) => {
    try {
      await api.post("/cloud-infra/deployments/canary/weight", { weight });
      onLogMessage(`Adjusted Canary traffic routing weight to ${weight}%.`);
      fetchClusterStatus();
    } catch (err) {
      onError("Failed to adjust Canary traffic weight.");
    }
  };

  const handleSwitchBlueGreen = async () => {
    try {
      const res = await api.post("/cloud-infra/deployments/blue-green/switch");
      onLogMessage(`Switched active partition from ${res.data.previous_active.toUpperCase()} to ${res.data.current_active.toUpperCase()}.`);
      fetchClusterStatus();
    } catch (err) {
      onError("Failed to trigger Blue/Green active path switch.");
    }
  };

  const handlePromoteBuild = async () => {
    try {
      await api.post("/cloud-infra/deployments/promote");
      onLogMessage("Promoted Green candidate build to primary release stable tier.");
      fetchClusterStatus();
    } catch (err) {
      onError("Failed to promote green deployment build.");
    }
  };

  const handleTriggerErrorAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/monitoring/errors/trigger", { message: syntheticMessage });
      onLogMessage("Synthetic exception alert dispatched into logging center.");
      setSyntheticMessage("");
      fetchClusterStatus();
    } catch (err) {
      onError("Failed to trigger test error alert.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }} className="animate-fade-in">
      
      {/* Sub tabs selector */}
      <div style={{ display: "flex", gap: "10px", borderBottom: "1px solid var(--glass-border)", paddingBottom: "10px" }}>
        <button
          onClick={() => setActiveTab("infra")}
          className={`glass-btn ${activeTab === "infra" ? "" : "glass-btn-secondary"}`}
          style={{ fontSize: "12px", padding: "6px 16px" }}
        >
          🧱 Clustered Infrastructure
        </button>
        <button
          onClick={() => setActiveTab("operations")}
          className={`glass-btn ${activeTab === "operations" ? "" : "glass-btn-secondary"}`}
          style={{ fontSize: "12px", padding: "6px 16px" }}
        >
          ⚙️ Operations & Monitoring
        </button>
      </div>

      {activeTab === "infra" ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: "25px" }}>
          
          {/* LEFT COLUMN: Cluster Health grids, Scaling console, and audit logs */}
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            
            {/* Probes & overall health grid */}
            {statusData && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "15px" }}>
                <div className="glass-panel" style={{ padding: "12px", borderLeft: "4px solid #10b981", background: "rgba(255,255,255,0.01)" }}>
                  <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>PG Vector Cluster</div>
                  <div style={{ fontSize: "14px", fontWeight: "bold", marginTop: "4px" }}>🟢 {statusData.postgres_cluster.status.toUpperCase()}</div>
                  <div style={{ fontSize: "9px", color: "var(--text-muted)", marginTop: "2px" }}>Nodes: 3 replicated</div>
                </div>
                <div className="glass-panel" style={{ padding: "12px", borderLeft: "4px solid #10b981", background: "rgba(255,255,255,0.01)" }}>
                  <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Redis Cache Shards</div>
                  <div style={{ fontSize: "14px", fontWeight: "bold", marginTop: "4px" }}>🟢 {statusData.redis_cluster.status.toUpperCase()}</div>
                  <div style={{ fontSize: "9px", color: "var(--text-muted)", marginTop: "2px" }}>Shards: {statusData.redis_cluster.shards_count} | Clients: {statusData.redis_cluster.connected_clients}</div>
                </div>
                <div className="glass-panel" style={{ padding: "12px", borderLeft: "4px solid #10b981", background: "rgba(255,255,255,0.01)" }}>
                  <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Object Storage</div>
                  <div style={{ fontSize: "14px", fontWeight: "bold", marginTop: "4px" }}>🟢 {statusData.object_storage_s3.status.toUpperCase()}</div>
                  <div style={{ fontSize: "9px", color: "var(--text-muted)", marginTop: "2px" }}>Size: {(statusData.object_storage_s3.total_size_bytes / 1000000000).toFixed(0)} GB | {statusData.object_storage_s3.provider}</div>
                </div>
                <div className="glass-panel" style={{ padding: "12px", borderLeft: "4px solid #10b981", background: "rgba(255,255,255,0.01)" }}>
                  <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>K8s Probes</div>
                  <div style={{ fontSize: "10px", fontWeight: "bold", marginTop: "4px", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span>Liveness: <strong style={{ color: "#10b981" }}>PASSING</strong></span>
                    <span>Readiness: <strong style={{ color: "#10b981" }}>PASSING</strong></span>
                  </div>
                </div>
              </div>
            )}

            {/* Horizontal scale console */}
            <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <h3 style={{ fontSize: "14px", fontWeight: "700" }}>Horizontal Backend Pod Scaling</h3>
              
              {statusData && (
                <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", flex: 1 }}>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Target Replica Replications (min: {statusData.horizontal_scaling.min_replicas}, max: {statusData.horizontal_scaling.max_replicas})</span>
                    <div style={{ display: "flex", alignItems: "center", gap: "15px" }}>
                      <input
                        type="range"
                        min={statusData.horizontal_scaling.min_replicas}
                        max={statusData.horizontal_scaling.max_replicas}
                        value={targetReplicas}
                        onChange={e => setTargetReplicas(parseInt(e.target.value) || 3)}
                        style={{ flex: 1 }}
                      />
                      <strong style={{ fontSize: "16px", color: "var(--accent-primary)" }}>{targetReplicas} Pods</strong>
                    </div>
                  </div>
                  <button onClick={handleApplyScaling} className="glass-btn" style={{ padding: "8px 16px", fontSize: "12px" }}>
                    Apply Scaling Config
                  </button>
                </div>
              )}
            </div>

            {/* Structured Audit logging trail */}
            <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
              <h3 style={{ fontSize: "14px", fontWeight: "700" }}>Cloud Configuration Audit Log</h3>

              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th style={{ padding: "6px" }}>Timestamp</th>
                    <th style={{ padding: "6px" }}>Actor</th>
                    <th style={{ padding: "6px" }}>Action</th>
                    <th style={{ padding: "6px", textAlign: "right" }}>IP Address</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log, idx) => (
                    <tr key={idx} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                      <td style={{ padding: "6px", color: "var(--text-muted)" }}>{log.timestamp}</td>
                      <td style={{ padding: "6px", fontWeight: "bold" }}>{log.actor}</td>
                      <td style={{ padding: "6px" }}>{log.action}</td>
                      <td style={{ padding: "6px", textAlign: "right", fontFamily: "monospace" }}>{log.ip_address}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

          </div>

          {/* RIGHT COLUMN: Backup manager, disaster recovery, and GPU worker registry */}
          <div className="glass-panel" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "20px", background: "rgba(255,255,255,0.01)" }}>
            
            {/* Disaster recovery action box */}
            <div>
              <h3 style={{ fontSize: "13px", fontWeight: "700", textTransform: "uppercase", color: "var(--text-muted)", marginBottom: "10px" }}>Backup & Disaster Recovery</h3>
              
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <button onClick={handleTriggerBackup} className="glass-btn" style={{ width: "100%", fontSize: "11px", padding: "8px" }}>
                  💾 Create DB Snapshot Backup
                </button>
                <button onClick={handleTriggerRestore} className="glass-btn glass-btn-secondary" style={{ width: "100%", fontSize: "11px", padding: "8px", border: "1px solid var(--accent-error)", color: "var(--accent-error)" }}>
                  ⚠️ Disaster Recovery Rollback
                </button>

                {statusData && (
                  <div style={{ fontSize: "10px", color: "var(--text-muted)", background: "rgba(0,0,0,0.2)", padding: "8px", borderRadius: "4px", marginTop: "5px" }}>
                    <div>Last Backup: <strong>{statusData.backups.last_backup_timestamp}</strong></div>
                    <div style={{ marginTop: "4px" }}>Available snapshot files:</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px", marginTop: "4px" }}>
                      {statusData.backups.history_files.map(f => (
                        <code key={f} style={{ fontSize: "9px" }}>- {f.slice(0, 25)}...</code>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* GPU Cluster pool registrations */}
            <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <h3 style={{ fontSize: "13px", fontWeight: "700", textTransform: "uppercase", color: "var(--text-muted)" }}>GPU Worker Clusters</h3>
                <button onClick={() => setIsRegisteringWorker(true)} className="glass-btn" style={{ fontSize: "9px", padding: "2px 6px" }}>
                  + Add Node
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ padding: "8px", background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", borderRadius: "6px", fontSize: "11px" }}>
                  <strong>gpu-worker-us-east-1.internal</strong>
                  <div style={{ color: "var(--text-muted)", fontSize: "9px", marginTop: "2px" }}>GPU: NVIDIA H100 (80GB VRAM)</div>
                  <div style={{ color: "#10b981", fontSize: "9px", marginTop: "2px", fontWeight: "bold" }}>● ONLINE</div>
                </div>
                <div style={{ padding: "8px", background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", borderRadius: "6px", fontSize: "11px" }}>
                  <strong>gpu-worker-us-east-2.internal</strong>
                  <div style={{ color: "var(--text-muted)", fontSize: "9px", marginTop: "2px" }}>GPU: NVIDIA A10G (24GB VRAM)</div>
                  <div style={{ color: "#10b981", fontSize: "9px", marginTop: "2px", fontWeight: "bold" }}>● ONLINE</div>
                </div>
              </div>
            </div>

          </div>
        </div>
      ) : (
        /* Operations Dashboard Pane */
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "25px" }}>
          
          {/* Left Column: Deployments & Logs */}
          <div style={{ display: "flex", flexDirection: "column", gap: "25px" }}>
            
            {/* Deployment Orchestrator Panel */}
            <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
              <h3 style={{ fontSize: "14px", fontWeight: "700" }}>🚀 Traffic Deployment Console</h3>
              {deployment && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                  <div style={{ background: "rgba(0,0,0,0.2)", padding: "12px", borderRadius: "6px", fontSize: "11px", display: "flex", flexDirection: "column", gap: "6px" }}>
                    <div>Active Strategy: <strong style={{ color: "var(--accent-primary)" }}>{deployment.strategy.toUpperCase()}</strong></div>
                    <div>Active Partition Partition: <strong style={{ textTransform: "capitalize", color: deployment.active_color === "blue" ? "#3b82f6" : "#10b981" }}>{deployment.active_color}</strong></div>
                    <div>Canary Weight: <strong>{deployment.canary_weight}% Traffic</strong></div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", justifyContent: "center" }}>
                    <div style={{ display: "flex", gap: "10px" }}>
                      <button onClick={handleSwitchBlueGreen} className="glass-btn" style={{ flex: 1, fontSize: "11px", padding: "6px" }}>
                        🔀 Blue/Green Switch
                      </button>
                      <button onClick={handlePromoteBuild} className="glass-btn glass-btn-secondary" style={{ flex: 1, fontSize: "11px", padding: "6px", color: "#10b981" }}>
                        ✅ Promote Build
                      </button>
                    </div>
                    <div style={{ fontSize: "11px", marginTop: "5px" }}>
                      <span style={{ display: "block", color: "var(--text-muted)", marginBottom: "4px" }}>Set Canary Traffic Weight:</span>
                      <div style={{ display: "flex", gap: "8px" }}>
                        {[0, 10, 25, 50, 100].map(w => (
                          <button
                            key={w}
                            onClick={() => handleUpdateCanaryWeight(w)}
                            style={{
                              padding: "2px 6px",
                              fontSize: "9px",
                              borderRadius: "4px",
                              background: deployment.canary_weight === w ? "var(--accent-primary)" : "rgba(255,255,255,0.05)",
                              border: "none",
                              color: "#fff",
                              cursor: "pointer"
                            }}
                          >
                            {w}%
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Loki Logs Scroll frame */}
            <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <h3 style={{ fontSize: "14px", fontWeight: "700" }}>📁 Loki Live Log Streamer</h3>
              <div style={{ background: "#050508", border: "1px solid var(--glass-border)", padding: "12px", borderRadius: "6px", fontFamily: "monospace", fontSize: "11px", minHeight: "200px", maxHeight: "250px", overflowY: "auto", color: "#a9b1d6" }}>
                {lokiLogs.map((log, idx) => (
                  <div key={idx} style={{ marginBottom: "6px", borderBottom: "1px solid rgba(255,255,255,0.02)", paddingBottom: "4px" }}>
                    <span style={{ color: "var(--text-muted)" }}>[{log.timestamp}]</span>{" "}
                    <span style={{ color: log.level === "ERROR" ? "var(--accent-error)" : (log.level === "WARNING" ? "#f59e0b" : "#10b981"), fontWeight: "bold" }}>
                      {log.level}
                    </span>{" "}
                    - {log.message}
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Right Column: OpenTelemetry Spans, Error tracking console */}
          <div style={{ display: "flex", flexDirection: "column", gap: "25px" }}>
            
            {/* OpenTelemetry traces */}
            <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <h3 style={{ fontSize: "14px", fontWeight: "700" }}>📡 OpenTelemetry Span Traces</h3>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th style={{ padding: "4px" }}>Trace ID</th>
                    <th style={{ padding: "4px" }}>Span Operation</th>
                    <th style={{ padding: "4px", textAlign: "right" }}>Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {otelSpans.map(span => (
                    <tr key={span.span_id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                      <td style={{ padding: "6px", fontFamily: "monospace", color: "var(--text-muted)" }}>{span.trace_id}</td>
                      <td style={{ padding: "6px", fontWeight: "bold" }}>{span.name}</td>
                      <td style={{ padding: "6px", textAlign: "right", color: span.status === "ERROR" ? "var(--accent-error)" : "#10b981" }}>{span.duration_ms} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Error Tracker & Synthetic Trigger */}
            <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <h3 style={{ fontSize: "14px", fontWeight: "700" }}>⚠️ Error Tracking Alerts</h3>
              
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {errorsAlerts.map(err => (
                  <div key={err.id} style={{ background: "rgba(239, 68, 68, 0.05)", border: "1px solid rgba(239, 68, 68, 0.2)", padding: "10px", borderRadius: "6px", fontSize: "11px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold", color: "var(--accent-error)" }}>
                      <span>{err.exception} [{err.service.toUpperCase()}]</span>
                      <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>{err.timestamp.slice(11, 19)}</span>
                    </div>
                    <div style={{ marginTop: "4px", color: "var(--text-secondary)" }}>{err.message}</div>
                  </div>
                ))}
                {errorsAlerts.length === 0 && (
                  <div style={{ padding: "10px", textAlign: "center", color: "var(--text-muted)", fontSize: "11px" }}>No exception events.</div>
                )}
              </div>

              <form onSubmit={handleTriggerErrorAlert} style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "12px", display: "flex", gap: "8px", alignItems: "flex-end" }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: "block", fontSize: "10px", color: "var(--text-muted)", marginBottom: "4px" }}>Trigger Synthetic Alert Message</label>
                  <input type="text" className="glass-input" value={syntheticMessage} onChange={e => setSyntheticMessage(e.target.value)} required style={{ padding: "6px" }} />
                </div>
                <button type="submit" className="glass-btn" style={{ background: "var(--accent-error)", border: "1px solid var(--accent-error)", padding: "7px 14px", fontSize: "11px" }}>
                  Trigger Error
                </button>
              </form>
            </div>

          </div>

        </div>
      )}

      {/* MODAL: Add GPU node worker registry */}
      {isRegisteringWorker && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100, display: "flex", justifyContent: "center", alignItems: "center" }}>
          <form onSubmit={handleRegisterWorker} className="glass-panel" style={{ padding: "25px", width: "400px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Register GPU Cluster Worker</h3>
            
            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Host DNS domain path</label>
              <input type="text" className="glass-input" value={newHost} onChange={e => setNewHost(e.target.value)} required />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>GPU Hardware profile</label>
              <select className="glass-input" value={newGpuModel} onChange={e => setNewGpuModel(e.target.value)} style={{ background: "#1a1a24" }}>
                <option value="NVIDIA H100 Tensor Core">NVIDIA H100 Tensor Core (80GB)</option>
                <option value="NVIDIA A10G Tensor Core">NVIDIA A10G Tensor Core (24GB)</option>
                <option value="NVIDIA RTX 4090">NVIDIA RTX 4090 (24GB)</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>VRAM Limit (GB)</label>
              <input type="number" min="1" className="glass-input" value={newVram} onChange={e => setNewVram(parseInt(e.target.value) || 24)} required />
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
              <button type="submit" className="glass-btn" style={{ flex: 1 }}>Register Node</button>
              <button type="button" onClick={() => setIsRegisteringWorker(false)} className="glass-btn glass-btn-secondary" style={{ flex: 1 }}>Cancel</button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
