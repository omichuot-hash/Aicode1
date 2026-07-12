"use client";

import React, { useState, useEffect, useCallback } from "react";
import { api } from "../../auth-context";

// ─── Type definitions ────────────────────────────────────────────────────────

interface SecurityKPIs {
  active_sessions: number;
  registered_devices: number;
  active_api_keys: number;
  vault_secrets_count: number;
  total_roles: number;
  organizations_count: number;
  teams_count: number;
  failed_logins_24h: number;
  critical_security_events: number;
  warning_security_events: number;
  two_fa_enabled_users: number;
  two_fa_total_users: number;
  two_fa_adoption_pct: number;
  oauth_providers_enabled: number;
}

interface SecurityScore {
  score: number;
  grade: string;
  max: number;
}

interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  event: string;
  ip?: string;
  device?: string;
  severity: "info" | "warning" | "critical";
}

interface Role {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  created_at: string;
}

interface Session {
  id: string;
  user_email: string;
  device: string;
  ip_address: string;
  location: string;
  last_active: string;
  status: string;
}

interface ApiKey {
  id: string;
  name: string;
  key_masked: string;
  scopes: string[];
  status: string;
  created_at: string;
  last_used: string | null;
}

interface VaultSecret {
  name: string;
  environment: string;
  description: string;
  created_at: string;
  updated_at: string;
}

interface Device {
  id: string;
  user_email: string;
  device_name: string;
  device_type: string;
  os: string;
  browser: string;
  ip_address: string;
  trusted: boolean;
  last_seen: string;
}

interface OAuthProvider {
  id: string;
  name: string;
  enabled: boolean;
  client_id: string;
  scopes: string[];
}

interface SecurityDashboardProps {
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

type SubTab = "overview" | "rbac" | "sessions" | "apikeys" | "vault" | "audit";

// ─── Severity badge ───────────────────────────────────────────────────────────
const SeverityBadge: React.FC<{ severity: string }> = ({ severity }) => {
  const colors: Record<string, string> = {
    info: "#10b981",
    warning: "#f59e0b",
    critical: "#ef4444"
  };
  return (
    <span style={{
      background: colors[severity] || "#6b7280",
      color: "#fff",
      fontSize: "9px",
      padding: "2px 6px",
      borderRadius: "10px",
      fontWeight: "bold",
      textTransform: "uppercase"
    }}>
      {severity}
    </span>
  );
};

// ─── KPI Card ────────────────────────────────────────────────────────────────
const KpiCard: React.FC<{
  label: string; value: string | number; sub?: string; accent?: string;
}> = ({ label, value, sub, accent = "#6366f1" }) => (
  <div className="glass-panel" style={{ padding: "14px", borderLeft: `3px solid ${accent}` }}>
    <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "4px" }}>{label}</div>
    <div style={{ fontSize: "22px", fontWeight: "800", color: accent }}>{value}</div>
    {sub && <div style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "2px" }}>{sub}</div>}
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────
export const SecurityDashboard: React.FC<SecurityDashboardProps> = ({ onLogMessage, onError }) => {
  const [subTab, setSubTab] = useState<SubTab>("overview");
  const [kpis, setKpis] = useState<SecurityKPIs | null>(null);
  const [secScore, setSecScore] = useState<SecurityScore | null>(null);
  const [criticalEvents, setCriticalEvents] = useState<AuditLog[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [vaultSecrets, setVaultSecrets] = useState<VaultSecret[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [oauthProviders, setOauthProviders] = useState<OAuthProvider[]>([]);

  // Form states
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDesc, setNewRoleDesc] = useState("");
  const [newRolePerms, setNewRolePerms] = useState("projects.read");
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyScopes, setNewKeyScopes] = useState("projects.read");
  const [newSecretName, setNewSecretName] = useState("");
  const [newSecretValue, setNewSecretValue] = useState("");
  const [newSecretEnv, setNewSecretEnv] = useState("production");
  const [newSecretDesc, setNewSecretDesc] = useState("");
  const [auditSeverity, setAuditSeverity] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await api.get("/security/dashboard");
      setKpis(res.data.kpis);
      setSecScore(res.data.security_score);
      setCriticalEvents(res.data.recent_critical_events || []);
    } catch { /* non-blocking */ }
  }, []);

  const fetchRoles = useCallback(async () => {
    try {
      const res = await api.get("/security/rbac/roles");
      setRoles(res.data.roles);
    } catch { /* non-blocking */ }
  }, []);

  const fetchSessions = useCallback(async () => {
    try {
      const [sessRes, devRes, oauthRes] = await Promise.all([
        api.get("/security/sessions"),
        api.get("/security/devices"),
        api.get("/security/oauth/providers"),
      ]);
      setSessions(sessRes.data.sessions);
      setDevices(devRes.data.devices);
      setOauthProviders(oauthRes.data.providers);
    } catch { /* non-blocking */ }
  }, []);

  const fetchApiKeys = useCallback(async () => {
    try {
      const res = await api.get("/security/api-keys");
      setApiKeys(res.data.api_keys);
    } catch { /* non-blocking */ }
  }, []);

  const fetchVault = useCallback(async () => {
    try {
      const res = await api.get("/security/vault/secrets");
      setVaultSecrets(res.data.secrets);
    } catch { /* non-blocking */ }
  }, []);

  const fetchAudit = useCallback(async () => {
    try {
      const params = auditSeverity ? `?severity=${auditSeverity}` : "";
      const res = await api.get(`/security/audit-logs${params}`);
      setAuditLogs(res.data.logs);
    } catch { /* non-blocking */ }
  }, [auditSeverity]);

  useEffect(() => {
    fetchDashboard();
    const iv = setInterval(fetchDashboard, 8000);
    return () => clearInterval(iv);
  }, [fetchDashboard]);

  useEffect(() => {
    if (subTab === "rbac") fetchRoles();
    if (subTab === "sessions") fetchSessions();
    if (subTab === "apikeys") fetchApiKeys();
    if (subTab === "vault") fetchVault();
    if (subTab === "audit") fetchAudit();
  }, [subTab, fetchRoles, fetchSessions, fetchApiKeys, fetchVault, fetchAudit]);

  // ─── Actions ───────────────────────────────────────────────────────────────
  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/security/rbac/roles", {
        name: newRoleName,
        description: newRoleDesc,
        permissions: newRolePerms.split(",").map(p => p.trim()).filter(Boolean)
      });
      onLogMessage(`Role '${newRoleName}' created successfully.`);
      setNewRoleName(""); setNewRoleDesc(""); setNewRolePerms("projects.read");
      fetchRoles();
    } catch { onError("Failed to create role."); }
    setLoading(false);
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await api.delete(`/security/sessions/${sessionId}`);
      onLogMessage(`Session ${sessionId} revoked.`);
      fetchSessions();
    } catch { onError("Failed to revoke session."); }
  };

  const handleRevokeDevice = async (deviceId: string) => {
    try {
      await api.delete(`/security/devices/${deviceId}`);
      onLogMessage(`Device ${deviceId} revoked.`);
      fetchSessions();
    } catch { onError("Failed to revoke device."); }
  };

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post("/security/api-keys", {
        name: newKeyName,
        scopes: newKeyScopes.split(",").map(s => s.trim()).filter(Boolean)
      });
      onLogMessage(`API Key generated. Store it now — it won't be shown again: ${res.data.api_key}`);
      setNewKeyName(""); setNewKeyScopes("projects.read");
      fetchApiKeys();
    } catch { onError("Failed to generate API key."); }
    setLoading(false);
  };

  const handleRevokeKey = async (keyId: string) => {
    try {
      await api.delete(`/security/api-keys/${keyId}`);
      onLogMessage(`API key ${keyId} revoked.`);
      fetchApiKeys();
    } catch { onError("Failed to revoke API key."); }
  };

  const handleStoreSecret = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/security/vault/secrets", {
        name: newSecretName.toUpperCase().replace(/\s+/g, "_"),
        value: newSecretValue,
        environment: newSecretEnv,
        description: newSecretDesc
      });
      onLogMessage(`Secret '${newSecretName}' stored in vault.`);
      setNewSecretName(""); setNewSecretValue(""); setNewSecretDesc("");
      fetchVault();
    } catch { onError("Failed to store secret."); }
    setLoading(false);
  };

  const handleDeleteSecret = async (name: string) => {
    try {
      await api.delete(`/security/vault/secrets/${name}`);
      onLogMessage(`Secret '${name}' deleted from vault.`);
      fetchVault();
    } catch { onError("Failed to delete secret."); }
  };

  // ─── Sub-tab nav ───────────────────────────────────────────────────────────
  const subTabs: { key: SubTab; label: string }[] = [
    { key: "overview", label: "🛡️ Overview" },
    { key: "rbac", label: "🔑 RBAC & Roles" },
    { key: "sessions", label: "📱 Sessions & Devices" },
    { key: "apikeys", label: "🗝️ API Keys" },
    { key: "vault", label: "🔒 Secret Vault" },
    { key: "audit", label: "📋 Audit Log" },
  ];

  const scoreColor = secScore
    ? secScore.score >= 90 ? "#10b981" : secScore.score >= 75 ? "#f59e0b" : "#ef4444"
    : "#6b7280";

  return (
    <div className="animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

      {/* Sub-tab Navigation */}
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {subTabs.map(t => (
          <button
            key={t.key}
            onClick={() => setSubTab(t.key)}
            className={`glass-btn ${subTab === t.key ? "" : "glass-btn-secondary"}`}
            style={{ padding: "7px 14px", fontSize: "12px" }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ─── OVERVIEW ──────────────────────────────────────────────────────── */}
      {subTab === "overview" && kpis && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

          {/* Security Score Banner */}
          {secScore && (
            <div className="glass-panel" style={{
              padding: "20px", display: "flex", alignItems: "center", gap: "24px",
              borderLeft: `4px solid ${scoreColor}`
            }}>
              <div style={{ textAlign: "center", minWidth: "80px" }}>
                <div style={{ fontSize: "48px", fontWeight: "900", color: scoreColor, lineHeight: 1 }}>
                  {secScore.grade}
                </div>
                <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>Security Grade</div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                  <span style={{ fontSize: "13px", fontWeight: "600" }}>Security Posture Score</span>
                  <span style={{ fontWeight: "700", color: scoreColor }}>{secScore.score}/{secScore.max}</span>
                </div>
                <div style={{ background: "rgba(255,255,255,0.1)", borderRadius: "4px", height: "8px" }}>
                  <div style={{
                    width: `${secScore.score}%`, height: "100%",
                    background: scoreColor, borderRadius: "4px", transition: "width 0.5s ease"
                  }} />
                </div>
              </div>
            </div>
          )}

          {/* KPI Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px" }}>
            <KpiCard label="Active Sessions" value={kpis.active_sessions} accent="#6366f1" />
            <KpiCard label="Registered Devices" value={kpis.registered_devices} accent="#8b5cf6" />
            <KpiCard label="Active API Keys" value={kpis.active_api_keys} accent="#06b6d4" />
            <KpiCard label="Vault Secrets" value={kpis.vault_secrets_count} accent="#10b981" />
            <KpiCard label="Failed Logins (24h)" value={kpis.failed_logins_24h} accent="#ef4444" />
            <KpiCard label="Critical Events" value={kpis.critical_security_events} accent="#f97316" />
            <KpiCard
              label="2FA Adoption"
              value={`${kpis.two_fa_adoption_pct}%`}
              sub={`${kpis.two_fa_enabled_users}/${kpis.two_fa_total_users} users`}
              accent="#10b981"
            />
            <KpiCard label="OAuth Providers" value={kpis.oauth_providers_enabled} sub="enabled" accent="#3b82f6" />
          </div>

          {/* Second row */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "14px" }}>
            <KpiCard label="RBAC Roles" value={kpis.total_roles} accent="#a855f7" />
            <KpiCard label="Organizations" value={kpis.organizations_count} accent="#06b6d4" />
            <KpiCard label="Teams" value={kpis.teams_count} accent="#14b8a6" />
          </div>

          {/* Recent critical events */}
          {criticalEvents.length > 0 && (
            <div className="glass-panel" style={{ padding: "20px" }}>
              <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "12px", color: "#f59e0b" }}>
                ⚠️ Recent Critical Events
              </h3>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th style={{ padding: "6px", textAlign: "left" }}>Time</th>
                    <th style={{ padding: "6px", textAlign: "left" }}>Actor</th>
                    <th style={{ padding: "6px", textAlign: "left" }}>Event</th>
                    <th style={{ padding: "6px", textAlign: "right" }}>Severity</th>
                  </tr>
                </thead>
                <tbody>
                  {criticalEvents.map(ev => (
                    <tr key={ev.id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                      <td style={{ padding: "6px", color: "var(--text-muted)" }}>{ev.timestamp.slice(11, 19)}</td>
                      <td style={{ padding: "6px", fontWeight: "600" }}>{ev.actor}</td>
                      <td style={{ padding: "6px", fontFamily: "monospace" }}>{ev.event}</td>
                      <td style={{ padding: "6px", textAlign: "right" }}><SeverityBadge severity={ev.severity} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ─── RBAC & ROLES ──────────────────────────────────────────────────── */}
      {subTab === "rbac" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: "20px" }}>
          {/* Role matrix table */}
          <div className="glass-panel" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "700", marginBottom: "14px" }}>Role Permission Matrix</h3>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                  <th style={{ padding: "8px", textAlign: "left" }}>Role</th>
                  <th style={{ padding: "8px", textAlign: "left" }}>Description</th>
                  <th style={{ padding: "8px", textAlign: "left" }}>Permissions</th>
                  <th style={{ padding: "8px" }}>Created</th>
                </tr>
              </thead>
              <tbody>
                {roles.map(role => (
                  <tr key={role.id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                    <td style={{ padding: "8px" }}>
                      <span style={{
                        background: "rgba(99,102,241,0.15)", color: "#818cf8",
                        padding: "2px 8px", borderRadius: "10px", fontWeight: "600", fontSize: "10px"
                      }}>
                        {role.name}
                      </span>
                    </td>
                    <td style={{ padding: "8px", color: "var(--text-muted)" }}>{role.description}</td>
                    <td style={{ padding: "8px" }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "3px" }}>
                        {role.permissions.slice(0, 4).map(p => (
                          <code key={p} style={{
                            fontSize: "9px", background: "rgba(255,255,255,0.05)",
                            padding: "1px 4px", borderRadius: "3px"
                          }}>{p}</code>
                        ))}
                        {role.permissions.length > 4 && (
                          <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                            +{role.permissions.length - 4} more
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: "8px", textAlign: "center", fontSize: "10px", color: "var(--text-muted)" }}>
                      {role.created_at?.slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Create Role form */}
          <div className="glass-panel" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "14px", textTransform: "uppercase", color: "var(--text-muted)" }}>
              Create Custom Role
            </h3>
            <form onSubmit={handleCreateRole} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Role Name</label>
                <input className="glass-input" value={newRoleName} onChange={e => setNewRoleName(e.target.value)} required placeholder="e.g. Subtitle Editor" />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Description</label>
                <input className="glass-input" value={newRoleDesc} onChange={e => setNewRoleDesc(e.target.value)} placeholder="Role description" />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Permissions (comma-separated)</label>
                <textarea className="glass-input" value={newRolePerms} onChange={e => setNewRolePerms(e.target.value)}
                  rows={3} style={{ resize: "vertical" }} placeholder="projects.read, assets.write" />
              </div>
              <button type="submit" className="glass-btn" disabled={loading} style={{ padding: "8px" }}>
                {loading ? "Creating..." : "+ Create Role"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─── SESSIONS & DEVICES ────────────────────────────────────────────── */}
      {subTab === "sessions" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* OAuth Providers */}
          <div className="glass-panel" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "12px" }}>OAuth SSO Providers</h3>
            <div style={{ display: "flex", gap: "12px" }}>
              {oauthProviders.map(p => (
                <div key={p.id} style={{
                  padding: "12px 18px", background: "rgba(255,255,255,0.03)",
                  border: `1px solid ${p.enabled ? "var(--accent-primary)" : "var(--glass-border)"}`,
                  borderRadius: "8px", textAlign: "center", minWidth: "120px"
                }}>
                  <div style={{ fontSize: "13px", fontWeight: "700" }}>{p.name}</div>
                  <div style={{ fontSize: "10px", color: p.enabled ? "#10b981" : "#ef4444", marginTop: "4px" }}>
                    {p.enabled ? "● Enabled" : "○ Disabled"}
                  </div>
                  <div style={{ fontSize: "9px", color: "var(--text-muted)", marginTop: "4px" }}>
                    {p.scopes.join(", ")}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Sessions */}
          <div className="glass-panel" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "12px" }}>Active Sessions</h3>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                  <th style={{ padding: "8px", textAlign: "left" }}>User</th>
                  <th style={{ padding: "8px", textAlign: "left" }}>Device</th>
                  <th style={{ padding: "8px", textAlign: "left" }}>IP / Location</th>
                  <th style={{ padding: "8px", textAlign: "left" }}>Last Active</th>
                  <th style={{ padding: "8px" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map(sess => (
                  <tr key={sess.id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                    <td style={{ padding: "8px", fontWeight: "600" }}>{sess.user_email}</td>
                    <td style={{ padding: "8px", color: "var(--text-muted)" }}>{sess.device}</td>
                    <td style={{ padding: "8px" }}>
                      <div>{sess.ip_address}</div>
                      <div style={{ fontSize: "9px", color: "var(--text-muted)" }}>{sess.location}</div>
                    </td>
                    <td style={{ padding: "8px", fontSize: "10px", color: "var(--text-muted)" }}>
                      {sess.last_active.slice(11, 19)} UTC
                    </td>
                    <td style={{ padding: "8px", textAlign: "center" }}>
                      <button onClick={() => handleRevokeSession(sess.id)} className="glass-btn glass-btn-secondary"
                        style={{ fontSize: "9px", padding: "2px 8px", color: "#ef4444", border: "1px solid #ef4444" }}>
                        Revoke
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Registered Devices */}
          <div className="glass-panel" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "12px" }}>Registered Trusted Devices</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {devices.map(dev => (
                <div key={dev.id} style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "10px 14px",
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--glass-border)", borderRadius: "6px"
                }}>
                  <div>
                    <div style={{ fontSize: "12px", fontWeight: "600" }}>{dev.device_name}</div>
                    <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                      {dev.os} — {dev.browser} | IP: {dev.ip_address}
                    </div>
                    <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                      Last seen: {dev.last_seen.slice(0, 10)} | Owner: {dev.user_email}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    {dev.trusted && (
                      <span style={{ fontSize: "10px", color: "#10b981", fontWeight: "600" }}>● Trusted</span>
                    )}
                    <button onClick={() => handleRevokeDevice(dev.id)} className="glass-btn glass-btn-secondary"
                      style={{ fontSize: "9px", padding: "2px 8px", color: "#ef4444", border: "1px solid #ef4444" }}>
                      Revoke
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ─── API KEYS ──────────────────────────────────────────────────────── */}
      {subTab === "apikeys" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: "20px" }}>
          {/* Key list */}
          <div className="glass-panel" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "700", marginBottom: "14px" }}>API Keys</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {apiKeys.map(key => (
                <div key={key.id} style={{
                  padding: "12px 16px",
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--glass-border)",
                  borderRadius: "8px"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: "600" }}>{key.name}</div>
                      <code style={{ fontSize: "11px", color: "#10b981" }}>{key.key_masked}</code>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "6px" }}>
                        {key.scopes.map(s => (
                          <code key={s} style={{
                            fontSize: "9px", background: "rgba(99,102,241,0.15)",
                            color: "#818cf8", padding: "1px 5px", borderRadius: "3px"
                          }}>{s}</code>
                        ))}
                      </div>
                      <div style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "4px" }}>
                        Created: {key.created_at.slice(0, 10)} | Last used: {key.last_used ? key.last_used.slice(0, 10) : "Never"}
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px" }}>
                      <span style={{
                        fontSize: "9px", fontWeight: "bold",
                        color: key.status === "active" ? "#10b981" : "#ef4444"
                      }}>
                        {key.status.toUpperCase()}
                      </span>
                      <button onClick={() => handleRevokeKey(key.id)} className="glass-btn glass-btn-secondary"
                        style={{ fontSize: "9px", padding: "2px 8px", color: "#ef4444", border: "1px solid #ef4444" }}>
                        Revoke
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Generate Key form */}
          <div className="glass-panel" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "14px", textTransform: "uppercase", color: "var(--text-muted)" }}>
              Generate New API Key
            </h3>
            <form onSubmit={handleGenerateKey} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Key Name</label>
                <input className="glass-input" value={newKeyName} onChange={e => setNewKeyName(e.target.value)} required placeholder="e.g. CI Pipeline Key" />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Scopes (comma-separated)</label>
                <textarea className="glass-input" value={newKeyScopes} onChange={e => setNewKeyScopes(e.target.value)}
                  rows={3} style={{ resize: "vertical" }} placeholder="projects.read, assets.write" />
              </div>
              <div style={{
                fontSize: "10px", color: "#f59e0b",
                background: "rgba(245,158,11,0.1)", padding: "8px",
                borderRadius: "6px", border: "1px solid rgba(245,158,11,0.3)"
              }}>
                ⚠️ The API key will only be shown once at creation. Store it securely.
              </div>
              <button type="submit" className="glass-btn" disabled={loading} style={{ padding: "8px" }}>
                {loading ? "Generating..." : "🗝️ Generate API Key"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─── SECRET VAULT ──────────────────────────────────────────────────── */}
      {subTab === "vault" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: "20px" }}>
          {/* Secrets list */}
          <div className="glass-panel" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "700", marginBottom: "14px" }}>🔒 Encrypted Secret Vault</h3>
            <p style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "16px" }}>
              Secret values are encrypted at rest and never returned via the API. Only key names are visible.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {vaultSecrets.map(secret => (
                <div key={secret.name} style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "12px 16px",
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--glass-border)", borderRadius: "8px"
                }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <code style={{ fontSize: "13px", fontWeight: "700", color: "#10b981" }}>{secret.name}</code>
                      <span style={{
                        fontSize: "9px", background: "rgba(6,182,212,0.15)", color: "#06b6d4",
                        padding: "1px 6px", borderRadius: "10px"
                      }}>{secret.environment}</span>
                    </div>
                    <div style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "3px" }}>
                      {secret.description || "No description"}
                    </div>
                    <div style={{ fontSize: "9px", color: "var(--text-muted)", marginTop: "2px" }}>
                      Updated: {secret.updated_at?.slice(0, 10)}
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "4px" }}>
                    <span style={{ fontSize: "10px", color: "var(--text-muted)", fontFamily: "monospace" }}>
                      ••••••••••••
                    </span>
                    <button onClick={() => handleDeleteSecret(secret.name)} className="glass-btn glass-btn-secondary"
                      style={{ fontSize: "9px", padding: "2px 8px", color: "#ef4444", border: "1px solid #ef4444" }}>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Store Secret form */}
          <div className="glass-panel" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "14px", textTransform: "uppercase", color: "var(--text-muted)" }}>
              Store New Secret
            </h3>
            <form onSubmit={handleStoreSecret} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Key Name (UPPERCASE_FORMAT)</label>
                <input className="glass-input" value={newSecretName} onChange={e => setNewSecretName(e.target.value)} required placeholder="e.g. MY_API_KEY" />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Secret Value</label>
                <input type="password" className="glass-input" value={newSecretValue} onChange={e => setNewSecretValue(e.target.value)} required placeholder="Secret value" />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Environment</label>
                <select className="glass-input" value={newSecretEnv} onChange={e => setNewSecretEnv(e.target.value)} style={{ background: "#1a1a24" }}>
                  <option value="production">Production</option>
                  <option value="staging">Staging</option>
                  <option value="development">Development</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Description (optional)</label>
                <input className="glass-input" value={newSecretDesc} onChange={e => setNewSecretDesc(e.target.value)} placeholder="What is this secret for?" />
              </div>
              <button type="submit" className="glass-btn" disabled={loading} style={{ padding: "8px" }}>
                {loading ? "Storing..." : "🔒 Store Secret"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─── AUDIT LOG ─────────────────────────────────────────────────────── */}
      {subTab === "audit" && (
        <div className="glass-panel" style={{ padding: "20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "700" }}>📋 Security Audit Trail</h3>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Filter:</span>
              {["", "info", "warning", "critical"].map(sev => (
                <button key={sev} onClick={() => { setAuditSeverity(sev); }}
                  className={`glass-btn ${auditSeverity === sev ? "" : "glass-btn-secondary"}`}
                  style={{ padding: "4px 10px", fontSize: "10px" }}>
                  {sev || "All"}
                </button>
              ))}
            </div>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                <th style={{ padding: "8px", textAlign: "left" }}>Timestamp</th>
                <th style={{ padding: "8px", textAlign: "left" }}>Actor</th>
                <th style={{ padding: "8px", textAlign: "left" }}>Event</th>
                <th style={{ padding: "8px", textAlign: "left" }}>IP</th>
                <th style={{ padding: "8px", textAlign: "right" }}>Severity</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map(log => (
                <tr key={log.id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                  <td style={{ padding: "8px", color: "var(--text-muted)", fontFamily: "monospace" }}>{log.timestamp.slice(0, 19).replace("T", " ")}</td>
                  <td style={{ padding: "8px", fontWeight: "600" }}>{log.actor}</td>
                  <td style={{ padding: "8px", fontFamily: "monospace", fontSize: "10px" }}>{log.event}</td>
                  <td style={{ padding: "8px", color: "var(--text-muted)", fontFamily: "monospace" }}>{log.ip || "—"}</td>
                  <td style={{ padding: "8px", textAlign: "right" }}><SeverityBadge severity={log.severity} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
