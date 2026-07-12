"use client";

import React, { useState, useEffect, useRef } from "react";
import { api } from "../../auth-context";

interface AIDirectorPanelProps {
  projectId: string;
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

interface PlanEstimation {
  estimated_cost_usd: number;
  peak_vram_required_gb: number;
  vram_status: string;
}

interface MonitorData {
  vram: {
    total_gb: number;
    allocated_gb: number;
    utilization_pct: number;
  };
  analytics: {
    global_model_success_rate: number;
    provider_success_rates: {
      openai: number;
      gemini: number;
      claude: number;
      local: number;
    };
    cumulative_api_costs_usd: number;
  };
}

export const AIDirectorPanel: React.FC<AIDirectorPanelProps> = ({
  projectId,
  onLogMessage,
  onError
}) => {
  const [prompt, setPrompt] = useState<string>(
    "Write a short screenplay about space exploration, generate full storyboard frames, synthesize voice tracks, and render the final composite video."
  );
  
  // Estimation & Plan states
  const [estimatedPlan, setEstimatedPlan] = useState<Record<string, string[]> | null>(null);
  const [estimationMetrics, setEstimationMetrics] = useState<PlanEstimation | null>(null);
  const [isEstimating, setIsEstimating] = useState<boolean>(false);

  // Execution states
  const [activeWorkflowId, setActiveWorkflowId] = useState<string | null>(null);
  const [workflowStatus, setWorkflowStatus] = useState<string | null>(null);
  const [workflowCost, setWorkflowCost] = useState<number>(0.0);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);

  // Monitor metrics
  const [monitorData, setMonitorData] = useState<MonitorData | null>(null);

  const logsEndRef = useRef<HTMLDivElement>(null);
  const pollIntervalRef = useRef<any>(null);

  useEffect(() => {
    fetchMonitorData();
    const interval = setInterval(fetchMonitorData, 4000);
    return () => {
      clearInterval(interval);
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  const fetchMonitorData = async () => {
    try {
      const res = await api.get("/director/monitor");
      setMonitorData(res.data);
    } catch (err) {
      // Non-blocking log
    }
  };

  const handleEstimate = async () => {
    if (!prompt.trim()) {
      onError("Please input a prompt to estimate.");
      return;
    }
    setIsEstimating(true);
    setEstimatedPlan(null);
    setEstimationMetrics(null);
    try {
      const res = await api.post("/director/planner/estimate", { prompt });
      setEstimatedPlan(res.data.plan);
      setEstimationMetrics(res.data.estimation);
      onLogMessage("Workflow plan and resource estimation compiled.");
    } catch (err) {
      onError("Failed to compile orchestrator task plan.");
    } finally {
      setIsEstimating(false);
    }
  };

  const handleLaunch = async () => {
    if (!prompt.trim()) {
      onError("Prompt is required to launch AI Director.");
      return;
    }
    setIsExecuting(true);
    setLogs([]);
    setCompletedSteps([]);
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
    }

    try {
      const res = await api.post("/director/run", {
        project_id: projectId,
        prompt: prompt
      });
      const wfId = res.data.workflow_id;
      setActiveWorkflowId(wfId);
      setWorkflowStatus("queued");
      setEstimatedPlan(res.data.plan);
      onLogMessage(`AI Director workflow '${wfId}' successfully launched.`);
      
      // Start polling status
      pollIntervalRef.current = setInterval(() => pollWorkflowStatus(wfId), 1500);
    } catch (err) {
      onError("Failed to launch workflow scheduler.");
      setIsExecuting(false);
    }
  };

  const pollWorkflowStatus = async (wfId: string) => {
    try {
      const res = await api.get(`/director/status/${wfId}`);
      setWorkflowStatus(res.data.status);
      setWorkflowCost(res.data.total_cost_usd);
      setCompletedSteps(res.data.shared_context_keys);
      setLogs(res.data.logs);

      if (res.data.status === "completed" || res.data.status === "failed" || res.data.status === "cancelled") {
        clearInterval(pollIntervalRef.current);
        setIsExecuting(false);
        onLogMessage(`AI Director execution reached terminal state: ${res.data.status.toUpperCase()}`);
        fetchMonitorData();
      }
    } catch (err) {
      clearInterval(pollIntervalRef.current);
      setIsExecuting(false);
    }
  };

  const handleCancel = async () => {
    if (!activeWorkflowId) return;
    try {
      await api.post("/director/cancel", { workflow_id: activeWorkflowId });
      onLogMessage("Cancellation request sent to orchestrator.");
    } catch (err) {
      onError("Failed to send cancellation request.");
    }
  };

  const handleResume = async () => {
    if (!activeWorkflowId) return;
    setIsExecuting(true);
    try {
      await api.post("/director/resume", {
        project_id: projectId,
        workflow_id: activeWorkflowId,
        prompt: prompt
      });
      onLogMessage("Resuming workflow from saved memory check points.");
      pollIntervalRef.current = setInterval(() => pollWorkflowStatus(activeWorkflowId), 1500);
    } catch (err: any) {
      onError(err.response?.data?.detail || "Failed to resume workflow.");
      setIsExecuting(false);
    }
  };

  const getStepStatus = (stepName: string) => {
    if (completedSteps.includes(stepName)) return "completed";
    if (workflowStatus === "running" && !completedSteps.includes(stepName)) {
      // Mock step checking
      const index = Object.keys(estimatedPlan || {}).indexOf(stepName);
      const completedCount = completedSteps.length;
      if (index === completedCount) return "running";
    }
    if (workflowStatus === "failed") return "failed";
    return "queued";
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "25px" }} className="animate-fade-in">
      
      {/* LEFT: Prompt Console & Plan Viewer */}
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        
        {/* Console Box */}
        <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>AI Director Console</h3>
            <span className="badge badge-success" style={{ fontSize: "10px", padding: "3px 8px" }}>Orchestrator v2.0</span>
          </div>

          <textarea
            className="glass-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Instruct the director on what script, audio tracks, storyboards, and overlays to orchestrate..."
            style={{ minHeight: "100px", fontSize: "13px", lineHeight: "1.5" }}
            disabled={isExecuting}
          />

          <div style={{ display: "flex", gap: "10px" }}>
            <button
              onClick={handleEstimate}
              className="glass-btn glass-btn-secondary"
              style={{ flex: 1, padding: "10px 0" }}
              disabled={isExecuting || isEstimating}
            >
              📊 {isEstimating ? "Estimating..." : "Estimate Budget & VRAM"}
            </button>
            <button
              onClick={handleLaunch}
              className="glass-btn"
              style={{ flex: 1, padding: "10px 0", borderColor: "var(--accent-primary)", color: "var(--accent-primary)" }}
              disabled={isExecuting}
            >
              🚀 Launch Director Workflow
            </button>
          </div>
        </div>

        {/* Plan Estimation Indicator */}
        {estimationMetrics && (
          <div className="glass-panel animate-fade-in" style={{ padding: "16px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px", background: "rgba(255,255,255,0.02)" }}>
            <div>
              <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Est. Task Cost</div>
              <div style={{ fontSize: "16px", fontWeight: "bold", color: "var(--accent-primary)" }}>${estimationMetrics.estimated_cost_usd} USD</div>
            </div>
            <div>
              <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Peak VRAM Demand</div>
              <div style={{ fontSize: "16px", fontWeight: "bold" }}>{estimationMetrics.peak_vram_required_gb} GB</div>
            </div>
            <div>
              <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Resource Status</div>
              <div style={{ fontSize: "16px", fontWeight: "bold", color: estimationMetrics.vram_status === "Compatible" ? "#10b981" : "#f59e0b" }}>
                {estimationMetrics.vram_status}
              </div>
            </div>
          </div>
        )}

        {/* Directed Acyclic Graph (DAG) Plan Viewer */}
        {estimatedPlan && (
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h4 style={{ fontSize: "14px", fontWeight: "700" }}>Orchestrator Execution Plan (DAG)</h4>
            
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {Object.entries(estimatedPlan).map(([step, deps]) => {
                const status = getStepStatus(step);
                let badgeColor = "var(--text-muted)";
                let statusLabel = "QUEUED";
                let border = "1px solid var(--glass-border)";
                
                if (status === "completed") {
                  badgeColor = "#10b981";
                  statusLabel = "COMPLETED";
                  border = "1px solid rgba(16,185,129,0.3)";
                } else if (status === "running") {
                  badgeColor = "var(--accent-primary)";
                  statusLabel = "EXECUTING...";
                  border = "1px solid rgba(0,136,255,0.5)";
                } else if (status === "failed") {
                  badgeColor = "var(--accent-error)";
                  statusLabel = "FAILED";
                  border = "1px solid rgba(239,68,68,0.4)";
                }

                return (
                  <div
                    key={step}
                    className="glass-card"
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "12px 18px",
                      margin: 0,
                      border: border,
                      background: status === "running" ? "rgba(0,136,255,0.03)" : "rgba(255,255,255,0.01)"
                    }}
                  >
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: "bold" }}>
                        {step.replace("_", " ").toUpperCase()}
                      </div>
                      {deps.length > 0 && (
                        <div style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "2px" }}>
                          Requires: {deps.join(", ")}
                        </div>
                      )}
                    </div>
                    
                    <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "4px", background: `${badgeColor}15`, border: `1px solid ${badgeColor}`, color: badgeColor, fontWeight: "bold" }}>
                      {statusLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>

      {/* RIGHT: Live Logs, Monitor & Controls */}
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        
        {/* Action Controls */}
        {activeWorkflowId && (
          <div className="glass-panel" style={{ padding: "16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>Workflow ID: {activeWorkflowId.slice(0, 8)}...</div>
              <div style={{ fontSize: "14px", fontWeight: "bold", textTransform: "uppercase" }}>Status: {workflowStatus}</div>
            </div>
            
            <div style={{ display: "flex", gap: "8px" }}>
              {workflowStatus === "running" && (
                <button onClick={handleCancel} className="glass-btn" style={{ borderColor: "var(--accent-error)", color: "var(--accent-error)" }}>
                  Cancel Run
                </button>
              )}
              {workflowStatus === "cancelled" && (
                <button onClick={handleResume} className="glass-btn" style={{ borderColor: "var(--accent-success)", color: "var(--accent-success)" }}>
                  Resume Execution
                </button>
              )}
            </div>
          </div>
        )}

        {/* Real-time VRAM & GPU Monitor */}
        {monitorData && (
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h4 style={{ fontSize: "14px", fontWeight: "700" }}>Resource Scheduler Monitor</h4>
            
            {/* VRAM Meter */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>
                <span>GPU VRAM Allocation Status</span>
                <span>{monitorData.vram.allocated_gb.toFixed(1)} / {monitorData.vram.total_gb} GB ({monitorData.vram.utilization_pct}%)</span>
              </div>
              <div style={{ height: "8px", background: "rgba(255,255,255,0.05)", borderRadius: "4px", overflow: "hidden" }}>
                <div
                  style={{
                    height: "100%",
                    width: `${monitorData.vram.utilization_pct}%`,
                    background: monitorData.vram.utilization_pct > 80 ? "var(--accent-error)" : "var(--accent-primary)",
                    transition: "width 0.3s ease"
                  }}
                />
              </div>
            </div>

            {/* Provider Analytics health */}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", borderTop: "1px solid var(--glass-border)", paddingTop: "15px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--text-muted)" }}>
                <span>Provider Name</span>
                <span>Model Success Rate</span>
              </div>
              {Object.entries(monitorData.analytics.provider_success_rates).map(([pName, rate]) => (
                <div key={pName} style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                  <span style={{ textTransform: "capitalize" }}>🤖 {pName} API Router</span>
                  <span style={{ fontWeight: "bold" }}>{rate}%</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Live Logs Terminal Screen */}
        <div className="glass-panel" style={{ padding: "20px", flex: 1, display: "flex", flexDirection: "column", gap: "10px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h4 style={{ fontSize: "14px", fontWeight: "700" }}>Live Execution Logs</h4>
            {isExecuting && <span className="animate-pulse" style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981" }} />}
          </div>

          <div
            style={{
              flex: 1,
              minHeight: "220px",
              background: "#050508",
              padding: "15px",
              border: "1px solid var(--glass-border)",
              borderRadius: "6px",
              fontFamily: "monospace",
              fontSize: "11px",
              overflowY: "auto",
              color: "#a9b1d6",
              lineHeight: "1.6"
            }}
          >
            {logs.length === 0 ? (
              <div style={{ color: "var(--text-muted)" }}>Logs screen idle. Launch a workflow to print logs.</div>
            ) : (
              logs.map((logLine, idx) => {
                let color = "#a9b1d6";
                if (logLine.includes("completed")) color = "#10b981";
                if (logLine.includes("failed") || logLine.includes("exception")) color = "var(--accent-error)";
                if (logLine.includes("waiting") || logLine.includes("VRAM")) color = "#f59e0b";
                return (
                  <div key={idx} style={{ color, marginBottom: "4px" }}>
                    {logLine}
                  </div>
                );
              })
            )}
            <div ref={logsEndRef} />
          </div>
        </div>

      </div>

    </div>
  );
};
