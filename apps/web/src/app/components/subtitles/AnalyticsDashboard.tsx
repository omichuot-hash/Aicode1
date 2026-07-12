"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

interface KPI {
  total_tokens_consumed: number;
  average_gpu_utilization_pct: number;
  peak_vram_allocated_gb: number;
  cumulative_usd_billing: number;
}

interface ChartItem {
  day: string;
  tokens?: number;
  vram?: number;
}

interface Charts {
  token_usage_weekly: ChartItem[];
  vram_allocation_weekly_gb: ChartItem[];
}

interface DashboardData {
  kpis: KPI;
  charts: Charts;
}

interface AgentMetric {
  agent: string;
  calls_count: number;
  success_rate_pct: number;
  avg_latency_ms: number;
}

interface WorkflowMetric {
  total_dag_executions: number;
  completion_success_rate_pct: number;
  average_dag_run_duration_seconds: number;
  cached_steps_savings_usd: number;
}

interface ProjectAnalytic {
  project_id: string;
  name: string;
  tokens_count: number;
  renders_count: number;
  cost_usd: number;
}

interface UserAnalytic {
  email: string;
  actions_count: number;
  last_active: string;
  role: string;
}

interface ErrorAnalytic {
  error_type: string;
  count: number;
  affected_workflows_count: number;
}

interface AlertLog {
  id: string;
  level: string;
  message: string;
  timestamp: string;
}

interface AnalyticsDashboardProps {
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  onLogMessage,
  onError,
}) => {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [agents, setAgents] = useState<AgentMetric[]>([]);
  const [workflowMetrics, setWorkflowMetrics] = useState<WorkflowMetric | null>(null);
  const [projects, setProjects] = useState<ProjectAnalytic[]>([]);
  const [users, setUsers] = useState<UserAnalytic[]>([]);
  const [errors, setErrors] = useState<ErrorAnalytic[]>([]);
  const [alerts, setAlerts] = useState<AlertLog[]>([]);

  // Sub tab navigation
  const [activeTab, setActiveTab] = useState<"agents" | "workflows" | "users" | "errors">("agents");

  // Alert configuration
  const [isConfiguringRules, setIsConfiguringRules] = useState<boolean>(false);
  const [vramThreshold, setVramThreshold] = useState<number>(85);
  const [costThreshold, setCostThreshold] = useState<number>(15.0);
  const [errorRateThreshold, setErrorRateThreshold] = useState<number>(5);

  useEffect(() => {
    fetchAnalyticsData();
    const interval = setInterval(fetchAnalyticsData, 4000);
    return () => clearInterval(interval);
  }, []);

  const fetchAnalyticsData = async () => {
    try {
      const resDash = await api.get("/analytics/dashboard");
      setDashboardData(resDash.data);

      const resAgents = await api.get("/analytics/agents");
      setAgents(resAgents.data);

      const resWF = await api.get("/analytics/workflows");
      setWorkflowMetrics(resWF.data);

      const resProj = await api.get("/analytics/projects");
      setProjects(resProj.data);

      const resUsers = await api.get("/analytics/users");
      setUsers(resUsers.data);

      const resErrors = await api.get("/analytics/errors");
      setErrors(resErrors.data);

      const resAlerts = await api.get("/analytics/alerts");
      setAlerts(resAlerts.data.alerts);
    } catch (err) {
      // Non-blocking telemetry
    }
  };

  const handleUpdateRules = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/analytics/alerts/rules", {
        vram_threshold_pct: vramThreshold,
        cost_alert_threshold_usd: costThreshold,
        error_rate_threshold_pct: errorRateThreshold
      });
      onLogMessage("Alerting threshold metrics updated successfully.");
      setIsConfiguringRules(false);
      fetchAnalyticsData();
    } catch (err) {
      onError("Failed to update alerting configurations.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "25px" }} className="animate-fade-in">
      
      {/* SECTION 1: KPI Telemetry Cards */}
      {dashboardData && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "20px" }}>
          <div className="glass-panel" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Total Tokens Consumed</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", color: "var(--accent-primary)", marginTop: "4px" }}>
              {dashboardData.kpis.total_tokens_consumed.toLocaleString()}
            </div>
          </div>
          <div className="glass-panel" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Average GPU Load</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", color: "#10b981", marginTop: "4px" }}>
              {dashboardData.kpis.average_gpu_utilization_pct}%
            </div>
          </div>
          <div className="glass-panel" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Peak VRAM Allocation</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", marginTop: "4px" }}>
              {dashboardData.kpis.peak_vram_allocated_gb} GB
            </div>
          </div>
          <div className="glass-panel" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Accumulated Cost</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", marginTop: "4px" }}>
              ${dashboardData.kpis.cumulative_usd_billing.toFixed(2)}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: Control Toolbar */}
      <div className="glass-panel" style={{ padding: "16px", display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(255,255,255,0.01)" }}>
        <button onClick={() => setIsConfiguringRules(true)} className="glass-btn" style={{ fontSize: "12px" }}>
          ⚙ Configure Alerting Rules
        </button>

        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
          Real-time diagnostics streaming active.
        </span>
      </div>

      {/* SECTION 3: Charts and Warnings alerts split */}
      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "25px" }}>
        
        {/* Weekly Resource telemetry charts visualizers */}
        {dashboardData && (
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "700" }}>Weekly Telemetry Load Profiles</h3>
            
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
              
              {/* Token chart representation */}
              <div>
                <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Token consumption load (by Day)</span>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "12px" }}>
                  {dashboardData.charts.token_usage_weekly.map(item => (
                    <div key={item.day} style={{ fontSize: "11px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "2px" }}>
                        <span>{item.day}</span>
                        <span>{item.tokens?.toLocaleString()} tokens</span>
                      </div>
                      <div style={{ height: "5px", background: "rgba(255,255,255,0.05)", borderRadius: "2px", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${(item.tokens || 0) / 600000 * 100}%`, background: "var(--accent-primary)" }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* VRAM chart representation */}
              <div>
                <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>VRAM Allocation load (by Day)</span>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "12px" }}>
                  {dashboardData.charts.vram_allocation_weekly_gb.map(item => (
                    <div key={item.day} style={{ fontSize: "11px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "2px" }}>
                        <span>{item.day}</span>
                        <span>{item.vram} GB</span>
                      </div>
                      <div style={{ height: "5px", background: "rgba(255,255,255,0.05)", borderRadius: "2px", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${(item.vram || 0) / 16 * 100}%`, background: "#10b981" }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Real-time alerting logger notifications */}
        <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
          <h3 style={{ fontSize: "15px", fontWeight: "700" }}>Recent System Alerts Log</h3>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "250px", overflowY: "auto" }}>
            {alerts.map(alert => {
              const isCritical = alert.level === "critical";
              return (
                <div
                  key={alert.id}
                  style={{
                    padding: "10px 14px",
                    borderRadius: "6px",
                    background: isCritical ? "rgba(239,68,68,0.1)" : "rgba(245,158,11,0.1)",
                    border: isCritical ? "1px solid var(--accent-error)" : "1px solid #f59e0b",
                    fontSize: "11px"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold", marginBottom: "4px" }}>
                    <span style={{ color: isCritical ? "var(--accent-error)" : "#f59e0b" }}>{alert.level.toUpperCase()} ALERT</span>
                    <span style={{ color: "var(--text-muted)", fontSize: "9px" }}>{alert.timestamp}</span>
                  </div>
                  <div style={{ color: "var(--text-secondary)" }}>{alert.message}</div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* SECTION 4: Sub-tabs tables breakdown */}
      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "25px" }}>
        
        {/* Details sub panels switcher */}
        <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
          <div style={{ display: "flex", gap: "10px", borderBottom: "1px solid var(--glass-border)", paddingBottom: "10px" }}>
            <button onClick={() => setActiveTab("agents")} className={`glass-btn ${activeTab === "agents" ? "" : "glass-btn-secondary"}`} style={{ fontSize: "11px", padding: "4px 12px" }}>
              🤖 AI Agents metrics
            </button>
            <button onClick={() => setActiveTab("workflows")} className={`glass-btn ${activeTab === "workflows" ? "" : "glass-btn-secondary"}`} style={{ fontSize: "11px", padding: "4px 12px" }}>
              🔗 Visual Pipelines stats
            </button>
            <button onClick={() => setActiveTab("users")} className={`glass-btn ${activeTab === "users" ? "" : "glass-btn-secondary"}`} style={{ fontSize: "11px", padding: "4px 12px" }}>
              👥 User Activity telemetry
            </button>
            <button onClick={() => setActiveTab("errors")} className={`glass-btn ${activeTab === "errors" ? "" : "glass-btn-secondary"}`} style={{ fontSize: "11px", padding: "4px 12px" }}>
              ❌ System Errors Analysis
            </button>
          </div>

          {/* TAB 1: Agents */}
          {activeTab === "agents" && (
            <div className="glass-panel" style={{ padding: "16px" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th style={{ padding: "6px" }}>Agent Name</th>
                    <th style={{ padding: "6px" }}>Calls Count</th>
                    <th style={{ padding: "6px" }}>Success Rate</th>
                    <th style={{ padding: "6px", textAlign: "right" }}>Avg Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {agents.map(a => (
                    <tr key={a.agent} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                      <td style={{ padding: "6px", fontWeight: "bold" }}>{a.agent}</td>
                      <td style={{ padding: "6px" }}>{a.calls_count} calls</td>
                      <td style={{ padding: "6px", color: "#10b981", fontWeight: "bold" }}>{a.success_rate_pct}%</td>
                      <td style={{ padding: "6px", textAlign: "right" }}>{a.avg_latency_ms}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: Workflows */}
          {activeTab === "workflows" && workflowMetrics && (
            <div className="glass-panel" style={{ padding: "16px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", fontSize: "11px" }}>
              <div>
                <span style={{ color: "var(--text-muted)" }}>Total Workflow Executions</span>
                <div style={{ fontSize: "18px", fontWeight: "bold", marginTop: "4px" }}>{workflowMetrics.total_dag_executions} Runs</div>
              </div>
              <div>
                <span style={{ color: "var(--text-muted)" }}>Completion Success Ratio</span>
                <div style={{ fontSize: "18px", fontWeight: "bold", color: "#10b981", marginTop: "4px" }}>{workflowMetrics.completion_success_rate_pct}%</div>
              </div>
              <div>
                <span style={{ color: "var(--text-muted)" }}>Average Run Latency</span>
                <div style={{ fontSize: "18px", fontWeight: "bold", marginTop: "4px" }}>{workflowMetrics.average_dag_run_duration_seconds} seconds</div>
              </div>
              <div>
                <span style={{ color: "var(--text-muted)" }}>Cache hit Savings</span>
                <div style={{ fontSize: "18px", fontWeight: "bold", color: "var(--accent-primary)", marginTop: "4px" }}>${workflowMetrics.cached_steps_savings_usd.toFixed(2)}</div>
              </div>
            </div>
          )}

          {/* TAB 3: Users */}
          {activeTab === "users" && (
            <div className="glass-panel" style={{ padding: "16px" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th style={{ padding: "6px" }}>Member Email</th>
                    <th style={{ padding: "6px" }}>Action Counts</th>
                    <th style={{ padding: "6px" }}>Workspace Role</th>
                    <th style={{ padding: "6px", textAlign: "right" }}>Last Active</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.email} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                      <td style={{ padding: "6px", fontWeight: "bold" }}>{u.email}</td>
                      <td style={{ padding: "6px" }}>{u.actions_count} actions</td>
                      <td style={{ padding: "6px" }}>
                        <span className="badge badge-success">{u.role}</span>
                      </td>
                      <td style={{ padding: "6px", textAlign: "right" }}>{u.last_active}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 4: Errors */}
          {activeTab === "errors" && (
            <div className="glass-panel" style={{ padding: "16px" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th style={{ padding: "6px" }}>Error Type</th>
                    <th style={{ padding: "6px" }}>Occurrence count</th>
                    <th style={{ padding: "6px", textAlign: "right" }}>Workflows Affected</th>
                  </tr>
                </thead>
                <tbody>
                  {errors.map(err => (
                    <tr key={err.error_type} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                      <td style={{ padding: "6px", color: "var(--accent-error)", fontWeight: "bold" }}>{err.error_type}</td>
                      <td style={{ padding: "6px" }}>{err.count} failures</td>
                      <td style={{ padding: "6px", textAlign: "right" }}>{err.affected_workflows_count} runs</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </div>

        {/* Project resource consumption breakdown list */}
        <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
          <h3 style={{ fontSize: "15px", fontWeight: "700" }}>Project Telemetry Costs</h3>

          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                <th style={{ padding: "6px" }}>Project Name</th>
                <th style={{ padding: "6px" }}>Renders count</th>
                <th style={{ padding: "6px", textAlign: "right" }}>Cost USD</th>
              </tr>
            </thead>
            <tbody>
              {projects.map(p => (
                <tr key={p.project_id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                  <td style={{ padding: "6px", fontWeight: "bold" }}>{p.name}</td>
                  <td style={{ padding: "6px" }}>{p.renders_count} renders</td>
                  <td style={{ padding: "6px", textAlign: "right", color: "#10b981", fontWeight: "bold" }}>${p.cost_usd.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </div>

      {/* MODAL: Configure rules */}
      {isConfiguringRules && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100, display: "flex", justifyContent: "center", alignItems: "center" }}>
          <form onSubmit={handleUpdateRules} className="glass-panel" style={{ padding: "25px", width: "400px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Configure Alert Thresholds</h3>
            
            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>VRAM Utilization Threshold (%)</label>
              <input type="number" min="10" max="100" className="glass-input" value={vramThreshold} onChange={e => setVramThreshold(parseInt(e.target.value) || 90)} required />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Hourly Billing threshold limit (USD)</label>
              <input type="number" min="1" className="glass-input" value={costThreshold} onChange={e => setCostThreshold(parseFloat(e.target.value) || 10.0)} required />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>System Error Rate Threshold (%)</label>
              <input type="number" min="1" max="50" className="glass-input" value={errorRateThreshold} onChange={e => setErrorRateThreshold(parseInt(e.target.value) || 5)} required />
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
              <button type="submit" className="glass-btn" style={{ flex: 1 }}>Update Thresholds</button>
              <button type="button" onClick={() => setIsConfiguringRules(false)} className="glass-btn glass-btn-secondary" style={{ flex: 1 }}>Cancel</button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
