"use client";

import React, { useState, useEffect, useCallback } from "react";
import { api } from "../../auth-context";

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface SupervisorAgent {
  role: string;
  label: string;
  system_prompt: string;
  default_model: string;
  success_rate: number;
  latency_ms: number;
}

interface CronJob {
  job_id: string;
  name: string;
  cron_expression: string;
  target_agent: string;
  status: string;
  last_run: string | null;
}

interface QueueTask {
  id: string;
  task_type: string;
  priority: string;
  status: string;
  attempts: number;
  error_message: string | null;
  created_at: number;
}

interface QueueMetrics {
  enqueued_total: number;
  completed_total: number;
  failed_total: number;
  dlq_total: number;
}

interface KnowledgeDoc {
  id: string;
  filename: string;
  content: string;
  registered_at: string;
}

interface ModelRouteInfo {
  cost: number;
  latency: number;
  provider: string;
}

interface DashboardMetrics {
  kpis: {
    registered_agents_count: number;
    knowledge_base_documents_count: number;
    scheduler_jobs_count: number;
    total_enqueued_tasks: number;
    total_completed_tasks: number;
    queue_active_load: number;
  };
  success_rate_avg: number;
  active_vram_allocation_gb: number;
}

interface AIOrchestrationDashboardProps {
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

type TabType = "supervisors" | "prompts" | "routing" | "memory" | "queues";

// ─── Component Helper ─────────────────────────────────────────────────────────

const KpiCard: React.FC<{ label: string; value: string | number; sub?: string; accent?: string }> = ({
  label, value, sub, accent = "#6366f1"
}) => (
  <div className="glass-card" style={{ padding: "14px", borderLeft: `3px solid ${accent}`, borderRadius: "8px", background: "rgba(255, 255, 255, 0.03)" }}>
    <div style={{ fontSize: "10px", color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: "4px" }}>{label}</div>
    <div style={{ fontSize: "22px", fontWeight: "800", color: accent }}>{value}</div>
    {sub && <div style={{ fontSize: "10px", color: "var(--text-secondary)", marginTop: "2px" }}>{sub}</div>}
  </div>
);

// ─── Component ────────────────────────────────────────────────────────────────

export const AIOrchestrationDashboard: React.FC<AIOrchestrationDashboardProps> = ({
  onLogMessage,
  onError
}) => {
  const [activeTab, setActiveTab] = useState<TabType>("supervisors");
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [agents, setAgents] = useState<SupervisorAgent[]>([]);
  const [prompts, setPrompts] = useState<Record<string, string>>({});
  const [intentMappings, setIntentMappings] = useState<Record<string, string>>({});
  const [optimizationWeight, setOptimizationWeight] = useState<number>(0.5);
  const [modelRules, setModelRules] = useState<Record<string, ModelRouteInfo>>({});
  const [memoryL2, setMemoryL2] = useState<Record<string, any>>({});
  const [compiledContext, setCompiledContext] = useState<Record<string, any>>({});
  const [kbDocs, setKbDocs] = useState<KnowledgeDoc[]>([]);
  const [cronJobs, setCronJobs] = useState<CronJob[]>([]);
  const [queueTasks, setQueueTasks] = useState<QueueTask[]>([]);
  const [queueMetrics, setQueueMetrics] = useState<QueueMetrics | null>(null);

  // Forms
  const [testPromptText, setTestPromptText] = useState("Draft an image prompt for a sci-fi cockpit");
  const [testRouteResult, setTestRouteResult] = useState<any>(null);
  const [newDocName, setNewDocName] = useState("");
  const [newDocContent, setNewDocContent] = useState("");
  const [newJobName, setNewJobName] = useState("");
  const [newJobCron, setNewJobCron] = useState("*/30 * * * *");
  const [newJobAgent, setNewJobAgent] = useState("director");
  const [triggerPrompt, setTriggerPrompt] = useState("Synthesize character speech dialogue tracks");
  const [triggerPriority, setTriggerPriority] = useState("medium");
  const [submitting, setSubmitting] = useState(false);

  // Fetch functions
  const fetchDashboardMetrics = useCallback(async () => {
    try {
      const res = await api.get("/orchestration/dashboard");
      setMetrics(res.data);
    } catch (err) { /* non-blocking */ }
  }, []);

  const fetchAgents = useCallback(async () => {
    try {
      const res = await api.get("/orchestration/agents");
      setAgents(res.data.agents);
    } catch (err) { /* non-blocking */ }
  }, []);

  const fetchPrompts = useCallback(async () => {
    try {
      const res = await api.get("/orchestration/prompts");
      setPrompts(res.data.library);
      setIntentMappings(res.data.intent_mappings);
    } catch (err) { /* non-blocking */ }
  }, []);

  const fetchModelRules = useCallback(async () => {
    try {
      const res = await api.get("/orchestration/model-rules");
      setOptimizationWeight(res.data.optimization_weight);
      setModelRules(res.data.rules);
    } catch (err) { /* non-blocking */ }
  }, []);

  const fetchMemory = useCallback(async () => {
    try {
      const res = await api.get("/orchestration/memory/default_proj");
      setMemoryL2(res.data.l2_project_scoped);
      setCompiledContext(res.data.compiled_context);
    } catch (err) { /* non-blocking */ }
  }, []);

  const fetchKb = useCallback(async () => {
    try {
      const res = await api.get("/orchestration/knowledge-base");
      setKbDocs(res.data.documents);
    } catch (err) { /* non-blocking */ }
  }, []);

  const fetchScheduler = useCallback(async () => {
    try {
      const res = await api.get("/orchestration/scheduler/jobs");
      setCronJobs(res.data.jobs);
    } catch (err) { /* non-blocking */ }
  }, []);

  const fetchQueues = useCallback(async () => {
    try {
      const res = await api.get("/orchestration/queue/tasks");
      setQueueTasks(res.data.tasks);
      setQueueMetrics(res.data.metrics);
    } catch (err) { /* non-blocking */ }
  }, []);

  // UseEffects for polling
  useEffect(() => {
    fetchDashboardMetrics();
    const iv = setInterval(fetchDashboardMetrics, 8000);
    return () => clearInterval(iv);
  }, [fetchDashboardMetrics]);

  useEffect(() => {
    if (activeTab === "supervisors") fetchAgents();
    if (activeTab === "prompts") fetchPrompts();
    if (activeTab === "routing") fetchModelRules();
    if (activeTab === "memory") { fetchMemory(); fetchKb(); }
    if (activeTab === "queues") { fetchScheduler(); fetchQueues(); }
  }, [activeTab, fetchAgents, fetchPrompts, fetchModelRules, fetchMemory, fetchKb, fetchScheduler, fetchQueues]);

  // Actions
  const handleTestRoute = async () => {
    try {
      const res = await api.post("/orchestration/prompts/route", { prompt: testPromptText });
      setTestRouteResult(res.data);
    } catch (err) {
      onError("Prompt intent classification dry-run failed.");
    }
  };

  const handleUpdateWeight = async (val: number) => {
    setOptimizationWeight(val);
    try {
      await api.put("/orchestration/model-rules", { optimization_weight: val });
      onLogMessage(`Model optimization prioritisation updated to ${val.toFixed(1)}`);
      fetchModelRules();
    } catch (err) {
      onError("Failed to adjust model optimizer settings.");
    }
  };

  const handleAddGroundingDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/orchestration/knowledge-base/ground", { filename: newDocName, content: newDocContent });
      onLogMessage(`Document "${newDocName}" uploaded to Project Knowledge Base.`);
      setNewDocName("");
      setNewDocContent("");
      fetchKb();
      fetchDashboardMetrics();
    } catch (err) {
      onError("Failed to register grounding file.");
    }
    setSubmitting(false);
  };

  const handleScheduleJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/orchestration/scheduler/jobs", {
        name: newJobName,
        cron_expression: newJobCron,
        target_agent: newJobAgent
      });
      onLogMessage(`New cron automation task "${newJobName}" scheduled successfully.`);
      setNewJobName("");
      fetchScheduler();
      fetchDashboardMetrics();
    } catch (err) {
      onError("Failed to schedule task cron.");
    }
    setSubmitting(false);
  };

  const handleTriggerJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post("/orchestration/queue/trigger", {
        project_id: "default_proj",
        prompt: triggerPrompt,
        priority: triggerPriority
      });
      onLogMessage(`Task enqueued into background worker processing queue (ID: ${res.data.task_id}).`);
      setTriggerPrompt("");
      fetchQueues();
      fetchDashboardMetrics();
    } catch (err) {
      onError("Failed to queue background worker process.");
    }
    setSubmitting(false);
  };

  return (
    <div className="animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Telemetry KPIs banner */}
      {metrics && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "12px" }}>
          <KpiCard label="Supervisors Registered" value={metrics.kpis.registered_agents_count} accent="#8b5cf6" />
          <KpiCard label="Grounding Docs" value={metrics.kpis.knowledge_base_documents_count} accent="#06b6d4" />
          <KpiCard label="Cron Tasks Active" value={metrics.kpis.scheduler_jobs_count} accent="#10b981" />
          <KpiCard label="Task Queue Total" value={metrics.kpis.total_enqueued_tasks} accent="#f59e0b" />
          <KpiCard label="Successful Runs" value={metrics.kpis.total_completed_tasks} accent="#10b981" />
          <KpiCard label="Active Queue Load" value={metrics.kpis.queue_active_load} accent="#ef4444" />
        </div>
      )}

      {/* Primary tab bar */}
      <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid var(--glass-border)", paddingBottom: "10px" }}>
        {(["supervisors", "prompts", "routing", "memory", "queues"] as TabType[]).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`glass-btn ${activeTab === tab ? "" : "glass-btn-secondary"}`}
            style={{ textTransform: "capitalize", padding: "6px 14px", fontSize: "12px" }}
          >
            {tab === "supervisors" && "🕵️ AI Supervisors"}
            {tab === "prompts" && "✍️ Shared Prompt Library"}
            {tab === "routing" && "🤖 Intent Routing"}
            {tab === "memory" && "🧠 Context & Grounding"}
            {tab === "queues" && "⚡ Schedulers & Queues"}
          </button>
        ))}
      </div>

      {/* 🕵️ SUPERVISORS */}
      {activeTab === "supervisors" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "16px" }}>
          <div className="glass-card" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "14px" }}>AI Supervisor Agent Registry</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px" }}>
              {agents.map(a => (
                <div key={a.role} className="glass-card" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px", alignItems: "center" }}>
                    <span style={{ fontWeight: "700", fontSize: "14px", color: "var(--accent-primary)" }}>{a.label}</span>
                    <span style={{ fontSize: "10px", background: "rgba(99,102,241,0.15)", color: "#818cf8", padding: "2px 6px", borderRadius: "10px" }}>
                      {a.default_model}
                    </span>
                  </div>
                  <p style={{ fontSize: "11px", color: "var(--text-secondary)", minHeight: "55px", marginBottom: "10px", lineHeight: 1.4 }}>
                    {a.system_prompt}
                  </p>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "var(--text-muted)", borderTop: "1px solid var(--glass-border)", paddingTop: "8px" }}>
                    <span>Success Rate: <strong style={{ color: "#10b981" }}>{a.success_rate}%</strong></span>
                    <span>Latency: <strong>{a.latency_ms}ms</strong></span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ✍️ SHARED PROMPT LIBRARY */}
      {activeTab === "prompts" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "20px" }}>
          <div className="glass-card" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "14px" }}>Shared System Prompt Library</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {Object.entries(prompts).map(([role, text]) => (
                <div key={role} style={{ borderBottom: "1px solid var(--glass-border)", paddingBottom: "10px" }}>
                  <div style={{ fontWeight: "700", fontSize: "12px", textTransform: "uppercase", color: "var(--text-secondary)", marginBottom: "4px" }}>
                    {role.replace("_", " ")} prompt
                  </div>
                  <code style={{ fontSize: "11px", display: "block", background: "rgba(0,0,0,0.2)", padding: "8px", borderRadius: "4px", whiteSpace: "pre-wrap" }}>
                    {text}
                  </code>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div className="glass-card" style={{ padding: "20px" }}>
              <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "10px" }}>Semantic Prompt Router</h3>
              <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "16px" }}>
                Dry-run routing classification to map natural language prompt inputs to target supervisors.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <textarea
                  className="glass-input"
                  rows={3}
                  value={testPromptText}
                  onChange={e => setTestPromptText(e.target.value)}
                  style={{ fontSize: "12px" }}
                />
                <button onClick={handleTestRoute} className="glass-btn" style={{ padding: "8px" }}>
                  Route Prompt Intent
                </button>
              </div>

              {testRouteResult && (
                <div className="glass-card" style={{ marginTop: "16px", padding: "12px", background: "rgba(0,0,0,0.2)", fontSize: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                    <span>Target Supervisor:</span>
                    <strong style={{ color: "var(--accent-primary)" }}>{testRouteResult.target_agent}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                    <span>Intent Class:</span>
                    <span style={{ fontFamily: "monospace" }}>{testRouteResult.resolved_intent}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Model Route:</span>
                    <span>{testRouteResult.recommended_model} ({testRouteResult.provider})</span>
                  </div>
                </div>
              )}
            </div>

            <div className="glass-card" style={{ padding: "20px" }}>
              <h3 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "10px" }}>Intent Keywords Map</h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {Object.entries(intentMappings).map(([kw, role]) => (
                  <span key={kw} style={{ fontSize: "10px", padding: "4px 8px", background: "rgba(255,255,255,0.05)", borderRadius: "4px", border: "1px solid var(--glass-border)" }}>
                    {kw} → <strong>{role.replace("_", " ")}</strong>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 🤖 INTENT ROUTING */}
      {activeTab === "routing" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "20px" }}>
          <div className="glass-card" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "10px" }}>Model Router Cost/Latency Weightings</h3>
            <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "20px" }}>
              Configure utility functions to prioritize model processing speed (Latency) or task execution cost (Billing).
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "20px", marginBottom: "24px" }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: "600", marginBottom: "8px" }}>
                  <span>Optimize for Billing Cost (Free / quantized local)</span>
                  <span>Optimize for Quality & Latency (High-end clouds)</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.1"
                  value={optimizationWeight}
                  onChange={e => handleUpdateWeight(parseFloat(e.target.value))}
                  style={{ width: "100%", height: "6px", accentColor: "var(--accent-primary)" }}
                />
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--text-muted)", marginTop: "4px" }}>
                  <span>Weight: 0.0</span>
                  <span style={{ color: "var(--accent-primary)", fontWeight: "700" }}>Current Weight: {optimizationWeight.toFixed(1)}</span>
                  <span>Weight: 1.0</span>
                </div>
              </div>
            </div>

            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)", textAlign: "left" }}>
                  <th style={{ padding: "8px" }}>Model Configuration</th>
                  <th style={{ padding: "8px" }}>Cloud Provider</th>
                  <th style={{ padding: "8px" }}>Cost per Unit</th>
                  <th style={{ padding: "8px", textAlign: "right" }}>Base Latency</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(modelRules).map(([model, rule]) => (
                  <tr key={model} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                    <td style={{ padding: "8px", fontWeight: "700" }}>{model}</td>
                    <td style={{ padding: "8px", textTransform: "uppercase" }}>{rule.provider}</td>
                    <td style={{ padding: "8px" }}>{rule.cost === 0 ? "FREE" : `$${rule.cost}`}</td>
                    <td style={{ padding: "8px", textAlign: "right", color: "var(--text-secondary)" }}>{rule.latency} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="glass-card" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "14px" }}>Auto-Failover Logic Schema</h3>
            <div style={{ fontSize: "12px", display: "flex", flexDirection: "column", gap: "10px", color: "var(--text-secondary)" }}>
              <div style={{ borderLeft: "3px solid var(--accent-primary)", paddingLeft: "8px" }}>
                <strong>Cloud Fallback Order:</strong>
                <p style={{ margin: "2px 0 0 0", fontSize: "11px" }}>OpenAI GPT-4o → Google Gemini 1.5 Pro → Claude 3.5 Sonnet → Local Llama 3</p>
              </div>
              <div style={{ borderLeft: "3px solid #10b981", paddingLeft: "8px" }}>
                <strong>VRAM Thresholds:</strong>
                <p style={{ margin: "2px 0 0 0", fontSize: "11px" }}>Automatic scheduling prevents concurrent loads exceeding 16.0 GB peaks.</p>
              </div>
              <div style={{ borderLeft: "3px solid #f59e0b", paddingLeft: "8px" }}>
                <strong>Error Mitigation:</strong>
                <p style={{ margin: "2px 0 0 0", fontSize: "11px" }}>Exponential retry cycles back off (2s, 4s, 8s) before fallback models are queried.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 🧠 CONTEXT & GROUNDING */}
      {activeTab === "memory" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "20px" }}>
          <div className="glass-card" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "14px" }}>Unified Context Memory Store</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <div style={{ fontWeight: "700", fontSize: "11px", color: "#f59e0b", textTransform: "uppercase", marginBottom: "4px" }}>
                  L3 global profile settings
                </div>
                <code style={{ fontSize: "11px", display: "block", background: "rgba(0,0,0,0.2)", padding: "8px", borderRadius: "4px" }}>
                  {JSON.stringify({ user_role: "enterprise_owner", credits_billing_profile: "active" }, null, 2)}
                </code>
              </div>

              <div>
                <div style={{ fontWeight: "700", fontSize: "11px", color: "#8b5cf6", textTransform: "uppercase", marginBottom: "4px" }}>
                  L2 project-scoped context block memory
                </div>
                <code style={{ fontSize: "11px", display: "block", background: "rgba(0,0,0,0.2)", padding: "8px", borderRadius: "4px" }}>
                  {JSON.stringify(memoryL2, null, 2)}
                </code>
              </div>

              <div>
                <div style={{ fontWeight: "700", fontSize: "11px", color: "#10b981", textTransform: "uppercase", marginBottom: "4px" }}>
                  L1 transient session variables
                </div>
                <code style={{ fontSize: "11px", display: "block", background: "rgba(0,0,0,0.2)", padding: "8px", borderRadius: "4px" }}>
                  {JSON.stringify(compiledContext, null, 2)}
                </code>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div className="glass-card" style={{ padding: "20px" }}>
              <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "14px" }}>Project Grounding Knowledge Base</h3>
              <form onSubmit={handleAddGroundingDoc} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>File Name</label>
                  <input
                    type="text"
                    className="glass-input"
                    value={newDocName}
                    onChange={e => setNewDocName(e.target.value)}
                    required
                    placeholder="e.g. Scriptwriting_Styles.txt"
                    style={{ fontSize: "11px", padding: "6px" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Reference Content</label>
                  <textarea
                    className="glass-input"
                    rows={4}
                    value={newDocContent}
                    onChange={e => setNewDocContent(e.target.value)}
                    required
                    placeholder="Type cinematic style conventions..."
                    style={{ fontSize: "11px" }}
                  />
                </div>
                <button type="submit" className="glass-btn" disabled={submitting} style={{ padding: "8px" }}>
                  Register Grounding Reference
                </button>
              </form>
            </div>

            <div className="glass-card" style={{ padding: "20px" }}>
              <h3 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "10px" }}>Knowledge Base Documents</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {kbDocs.map(doc => (
                  <div key={doc.id} className="glass-card" style={{ padding: "10px", background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)" }}>
                    <div style={{ fontWeight: "700", fontSize: "12px", color: "var(--accent-primary)" }}>{doc.filename}</div>
                    <div style={{ fontSize: "11px", color: "var(--text-secondary)", marginTop: "4px", overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
                      {doc.content}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ⚡ SCHEDULERS & QUEUES */}
      {activeTab === "queues" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "20px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div className="glass-card" style={{ padding: "20px" }}>
              <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "14px" }}>Background Task Queue</h3>
              <form onSubmit={handleTriggerJob} style={{ display: "flex", gap: "10px", marginBottom: "16px", alignItems: "flex-end" }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Submit Supervisor Prompt Task</label>
                  <input
                    type="text"
                    className="glass-input"
                    value={triggerPrompt}
                    onChange={e => setTriggerPrompt(e.target.value)}
                    required
                    placeholder="e.g. Schedule subtitle CPS compliance review"
                    style={{ fontSize: "11px", padding: "6px" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Priority</label>
                  <select
                    className="glass-input"
                    value={triggerPriority}
                    onChange={e => setTriggerPriority(e.target.value)}
                    style={{ background: "#1a1a24", fontSize: "11px", padding: "6px" }}
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="batch">Batch</option>
                  </select>
                </div>
                <button type="submit" className="glass-btn" disabled={submitting} style={{ padding: "7px 14px", fontSize: "12px" }}>
                  Queue Task
                </button>
              </form>

              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)", textAlign: "left" }}>
                    <th style={{ padding: "8px" }}>ID</th>
                    <th style={{ padding: "8px" }}>Type</th>
                    <th style={{ padding: "8px" }}>Priority</th>
                    <th style={{ padding: "8px" }}>Status</th>
                    <th style={{ padding: "8px", textAlign: "right" }}>Attempts</th>
                  </tr>
                </thead>
                <tbody>
                  {queueTasks.map(t => (
                    <tr key={t.id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                      <td style={{ padding: "8px", fontFamily: "monospace" }}>{t.id}</td>
                      <td style={{ padding: "8px" }}>{t.task_type}</td>
                      <td style={{ padding: "8px" }}>
                        <span style={{
                          fontSize: "9px", padding: "2px 6px", borderRadius: "10px", fontWeight: "700",
                          background: t.priority === "high" ? "rgba(239,68,68,0.15)" : "rgba(99,102,241,0.15)",
                          color: t.priority === "high" ? "#ef4444" : "#818cf8"
                        }}>
                          {t.priority}
                        </span>
                      </td>
                      <td style={{ padding: "8px" }}>
                        <span style={{
                          fontSize: "9px", padding: "2px 6px", borderRadius: "10px", fontWeight: "700",
                          background: t.status === "completed" ? "rgba(16,185,129,0.15)" : "rgba(245,158,11,0.15)",
                          color: t.status === "completed" ? "#10b981" : "#f59e0b"
                        }}>
                          {t.status}
                        </span>
                      </td>
                      <td style={{ padding: "8px", textAlign: "right" }}>{t.attempts}</td>
                    </tr>
                  ))}
                  {queueTasks.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ padding: "20px", textAlign: "center", color: "var(--text-muted)" }}>
                        No background queue tasks enqueued.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div className="glass-card" style={{ padding: "20px" }}>
              <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "14px" }}>Schedule Cron Tasks</h3>
              <form onSubmit={handleScheduleJob} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Cron Job Name</label>
                  <input
                    type="text"
                    className="glass-input"
                    value={newJobName}
                    onChange={e => setNewJobName(e.target.value)}
                    required
                    placeholder="e.g. Nightly script compliance sync"
                    style={{ fontSize: "11px", padding: "6px" }}
                  />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "10px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Cron Expression</label>
                    <input
                      type="text"
                      className="glass-input"
                      value={newJobCron}
                      onChange={e => setNewJobCron(e.target.value)}
                      required
                      placeholder="0 0 * * *"
                      style={{ fontSize: "11px", padding: "6px" }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Target Agent</label>
                    <select
                      className="glass-input"
                      value={newJobAgent}
                      onChange={e => setNewJobAgent(e.target.value)}
                      style={{ background: "#1a1a24", fontSize: "11px", padding: "6px" }}
                    >
                      <option value="director">AI Director</option>
                      <option value="producer">AI Producer</option>
                      <option value="screenwriter">AI Screenwriter</option>
                      <option value="subtitle_supervisor">AI Subtitle Supervisor</option>
                      <option value="voice_supervisor">AI Voice Supervisor</option>
                      <option value="asset_supervisor">AI Asset Supervisor</option>
                    </select>
                  </div>
                </div>
                <button type="submit" className="glass-btn" disabled={submitting} style={{ padding: "8px" }}>
                  Schedule Recurring Cron
                </button>
              </form>
            </div>

            <div className="glass-card" style={{ padding: "20px" }}>
              <h3 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "10px" }}>Scheduled Cron Automations</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {cronJobs.map(job => (
                  <div key={job.job_id} className="glass-card" style={{ padding: "10px", background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                      <span style={{ fontWeight: "700", fontSize: "12px", color: "var(--accent-primary)" }}>{job.name}</span>
                      <code style={{ fontSize: "10px", color: "#10b981" }}>{job.cron_expression}</code>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "var(--text-muted)" }}>
                      <span>Target: {job.target_agent.replace("_", " ")}</span>
                      <span>Last Run: {job.last_run ? job.last_run.slice(11, 16) : "Never"}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
