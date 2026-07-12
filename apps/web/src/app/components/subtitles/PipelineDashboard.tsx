"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

interface PipelineStep {
  name: string;
  status: "completed" | "running" | "pending" | "failed";
  dependencies: string[];
  progress: number;
}

interface PipelineState {
  id: string;
  project_id: string;
  status: string;
  steps: PipelineStep[];
  current_step: string;
  progress: number;
  analytics: {
    total_cost_usd: number;
    elapsed_seconds: number;
    parallel_execution_threads: number;
    api_success_rate: number;
  };
  logs: string[];
}

interface PipelineDashboardProps {
  projectId: string | null;
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const PipelineDashboard: React.FC<PipelineDashboardProps> = ({
  projectId,
  onLogMessage,
  onError,
}) => {
  const [pipeline, setPipeline] = useState<PipelineState | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchPipelineStatus();
  }, [projectId]);

  const fetchPipelineStatus = async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const res = await api.get(`/pipelines/project/${projectId}`);
      setPipeline(res.data);
    } catch (err) {
      console.error("Failed to load pipeline dashboard details", err);
    } finally {
      setLoading(false);
    }
  };

  const handleRunPipeline = async () => {
    if (!pipeline) return;
    setLoading(true);
    try {
      const res = await api.post(`/pipelines/${pipeline.id}/run`);
      setPipeline(res.data);
      onLogMessage("AI Production Pipeline execution completed!");
    } catch (err) {
      onError("Failed to execute pipeline workflow steps.");
    } finally {
      setLoading(false);
    }
  };

  const handleRetryPipeline = async () => {
    if (!pipeline) return;
    setLoading(true);
    try {
      const res = await api.post(`/pipelines/${pipeline.id}/retry`);
      setPipeline(res.data);
      onLogMessage("Failure recovery sequence triggered.");
    } catch (err) {
      onError("Pipeline retry trigger failure.");
    } finally {
      setLoading(false);
    }
  };

  const handleResumePipeline = async () => {
    if (!pipeline) return;
    setLoading(true);
    try {
      const res = await api.post(`/pipelines/${pipeline.id}/resume`);
      setPipeline(res.data);
      onLogMessage("Resumed workflow tasks from last checkpoint.");
    } catch (err) {
      onError("Failed to resume pipeline checkpoint.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 400px", gap: "25px", height: "calc(100vh - 180px)" }} className="animate-fade-in">
      
      {/* Column 1: Pipeline DAG Flow Chart */}
      <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2 style={{ fontSize: "20px", fontWeight: "700" }}>AI Production Pipeline</h2>
            <p style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
              Status: <span style={{ color: "var(--accent-primary)", fontWeight: "600" }}>{pipeline?.status?.toUpperCase()}</span> | Progress: {pipeline?.progress}%
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px" }}>
            <button onClick={handleRunPipeline} disabled={loading} className="glass-btn">
              Run Pipeline Steps
            </button>
            <button onClick={handleRetryPipeline} disabled={loading} className="glass-btn glass-btn-secondary">
              Retry Failed Steps
            </button>
            <button onClick={handleResumePipeline} disabled={loading} className="glass-btn glass-btn-secondary">
              Resume Checkpoint
            </button>
          </div>
        </div>

        {/* Dependency Graph visual blocks */}
        {pipeline && (
          <div style={{ display: "flex", flexDirection: "column", gap: "15px", padding: "15px", background: "rgba(0,0,0,0.15)", borderRadius: "8px", border: "1px solid var(--glass-border)" }}>
            <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--text-muted)" }}>Execution Dependency Graph</span>
            
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "12px" }}>
              {pipeline.steps.map(step => {
                let statusColor = "var(--text-muted)";
                let statusBg = "rgba(255,255,255,0.01)";
                
                if (step.status === "completed") {
                  statusColor = "var(--accent-success)";
                  statusBg = "rgba(16,185,129,0.08)";
                } else if (step.status === "running") {
                  statusColor = "var(--accent-primary)";
                  statusBg = "rgba(0,136,255,0.08)";
                } else if (step.status === "failed") {
                  statusColor = "var(--accent-error)";
                  statusBg = "rgba(239,68,68,0.08)";
                }

                return (
                  <div
                    key={step.name}
                    style={{
                      background: statusBg,
                      border: `1.5px solid ${selectedClipBorderColor(step.status)}`,
                      borderRadius: "6px",
                      padding: "10px",
                      boxShadow: step.status === "running" ? "0 0 10px var(--accent-primary-glow)" : "none"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <span style={{ fontWeight: "700", fontSize: "12px" }}>{step.name}</span>
                      <span style={{ fontSize: "9px", color: statusColor, fontWeight: "600" }}>{step.status.toUpperCase()}</span>
                    </div>
                    {/* step progress bar */}
                    <div style={{ width: "100%", background: "rgba(255,255,255,0.05)", height: "4px", borderRadius: "2px", overflow: "hidden" }}>
                      <div style={{ width: `${step.progress}%`, height: "100%", background: statusColor }} />
                    </div>
                    {step.dependencies.length > 0 && (
                      <span style={{ fontSize: "8px", color: "var(--text-secondary)", display: "block", marginTop: "4px" }}>
                        Depends: {step.dependencies.join(", ")}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Execution Log file terminal */}
        {pipeline && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--text-muted)" }}>Execution Logs</span>
            <div style={{ flex: 1, background: "#050508", border: "1px solid var(--glass-border)", padding: "15px", borderRadius: "6px", fontFamily: "monospace", fontSize: "11px", overflowY: "auto", minHeight: "200px" }}>
              {pipeline.logs.map((log, index) => (
                <div key={index} style={{ color: log.includes("COMPLETED") ? "var(--accent-success)" : "var(--text-primary)", marginBottom: "4px" }}>
                  {`[${new Date().toISOString().substring(11, 19)}] `}{log}
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* Column 2: Cost & API Analytics */}
      <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
        <h3 style={{ fontSize: "16px", fontWeight: "600" }}>Analytics & Billing Metrics</h3>

        {pipeline && (
          <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", padding: "15px", borderRadius: "6px" }}>
              <span style={{ fontSize: "11px", color: "var(--text-secondary)", display: "block" }}>API Token Expenses</span>
              <span style={{ fontSize: "24px", fontWeight: "800", color: "var(--accent-primary)" }}>
                ${pipeline.analytics.total_cost_usd.toFixed(4)} USD
              </span>
            </div>

            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", padding: "15px", borderRadius: "6px" }}>
              <span style={{ fontSize: "11px", color: "var(--text-secondary)", display: "block" }}>Elapsed Duration</span>
              <span style={{ fontSize: "20px", fontWeight: "700" }}>
                {pipeline.analytics.elapsed_seconds} seconds
              </span>
            </div>

            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", padding: "15px", borderRadius: "6px" }}>
              <span style={{ fontSize: "11px", color: "var(--text-secondary)", display: "block" }}>Parallel Engine Threads</span>
              <span style={{ fontSize: "20px", fontWeight: "700" }}>
                {pipeline.analytics.parallel_execution_threads} workers active
              </span>
            </div>

            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", padding: "15px", borderRadius: "6px" }}>
              <span style={{ fontSize: "11px", color: "var(--text-secondary)", display: "block" }}>API Gateway Success Rate</span>
              <span style={{ fontSize: "20px", fontWeight: "700", color: "var(--accent-success)" }}>
                {pipeline.analytics.api_success_rate}%
              </span>
            </div>
          </div>
        )}

      </div>

    </div>
  );
};

// border color resolver matching step status
function selectedClipBorderColor(status: string) {
  if (status === "completed") return "var(--accent-success)";
  if (status === "running") return "var(--accent-primary)";
  if (status === "failed") return "return var(--accent-error)";
  return "var(--glass-border)";
}
