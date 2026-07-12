"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

interface RoleInfo {
  name: string;
  level: number;
  permissions: string[];
}

interface PresenceUser {
  user_id: string;
  email: string;
  active_tab: string | null;
  active_document: string | null;
  last_seen: string;
  status: string;
}

interface CommentEntry {
  id: string;
  target_type: string;
  target_id: string;
  text: string;
  author: string;
  mentions: string[];
  created_at: string;
  resolved: boolean;
}

interface ReviewEntry {
  id: string;
  target_type: string;
  target_id: string;
  status: string;
  notes: string | null;
  submitted_by: string;
  reviewed_by: string | null;
  created_at: string;
}

interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  user: string;
  details: string;
}

interface CollaborationPanelProps {
  projectId: string | null;
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const CollaborationPanel: React.FC<CollaborationPanelProps> = ({
  projectId,
  onLogMessage,
  onError,
}) => {
  const [activeSection, setActiveSection] = useState<"team" | "presence" | "comments" | "reviews" | "audit">("team");
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [activeUsers, setActiveUsers] = useState<PresenceUser[]>([]);
  const [comments, setComments] = useState<CommentEntry[]>([]);
  const [reviews, setReviews] = useState<ReviewEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);

  // Comment form state
  const [commentText, setCommentText] = useState("");
  const [commentTarget, setCommentTarget] = useState("screenplay");
  const [commentMentions, setCommentMentions] = useState("");

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("Editor");

  useEffect(() => {
    loadRoles();
    loadPresence();
    loadReviews();
    loadAuditLogs();
  }, []);

  const loadRoles = async () => {
    try {
      const res = await api.get("/collaboration/roles");
      setRoles(res.data.roles);
    } catch { /* silent */ }
  };

  const loadPresence = async () => {
    try {
      const res = await api.get("/collaboration/presence/active");
      setActiveUsers(res.data.users);
    } catch { /* silent */ }
  };

  const loadReviews = async () => {
    try {
      const res = await api.get("/collaboration/reviews");
      setReviews(res.data.reviews);
    } catch { /* silent */ }
  };

  const loadAuditLogs = async () => {
    try {
      const res = await api.get("/collaboration/audit-logs");
      setAuditLogs(res.data.logs);
    } catch { /* silent */ }
  };

  const handleInvite = async () => {
    if (!inviteEmail) return;
    try {
      await api.post(`/collaboration/workspaces/default/invite`, {
        email: inviteEmail, role: inviteRole
      });
      onLogMessage(`Invited ${inviteEmail} as ${inviteRole}`);
      setInviteEmail("");
    } catch {
      onError("Failed to send invitation.");
    }
  };

  const handlePostComment = async () => {
    if (!commentText) return;
    try {
      const mentions = commentMentions ? commentMentions.split(",").map(s => s.trim()) : [];
      const res = await api.post("/collaboration/comments", {
        target_type: commentTarget,
        target_id: projectId || "default",
        text: commentText,
        mentions
      });
      setComments(prev => [res.data.comment, ...prev]);
      setCommentText("");
      setCommentMentions("");
      onLogMessage("Comment posted.");
    } catch {
      onError("Failed to post comment.");
    }
  };

  const handleSubmitReview = async () => {
    try {
      const res = await api.post("/collaboration/reviews", {
        target_type: "project",
        target_id: projectId || "default",
        status: "pending",
        notes: "Please review the latest changes."
      });
      setReviews(prev => [res.data, ...prev]);
      onLogMessage("Review request submitted.");
    } catch {
      onError("Failed to submit review.");
    }
  };

  const sectionTabs = [
    { key: "team" as const, label: "👥 Team & RBAC" },
    { key: "presence" as const, label: "🟢 Presence" },
    { key: "comments" as const, label: "💬 Comments" },
    { key: "reviews" as const, label: "✅ Reviews" },
    { key: "audit" as const, label: "📋 Audit Log" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px", height: "calc(100vh - 180px)" }} className="animate-fade-in">
      
      {/* Section Tabs */}
      <div className="glass-panel" style={{ padding: "8px 16px", display: "flex", gap: "8px" }}>
        {sectionTabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveSection(tab.key)}
            className="glass-btn"
            style={{
              fontSize: "12px",
              padding: "6px 14px",
              background: activeSection === tab.key ? "rgba(0,136,255,0.15)" : "transparent",
              border: activeSection === tab.key ? "1px solid var(--accent-primary)" : "1px solid var(--glass-border)",
              color: activeSection === tab.key ? "var(--accent-primary)" : "var(--text-secondary)"
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Team & RBAC Section */}
      {activeSection === "team" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", flex: 1, overflow: "hidden" }}>
          {/* Invite Panel */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Invite Team Member</h3>
            <input
              type="email"
              placeholder="Email address..."
              value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)}
              className="glass-input"
              style={{ fontSize: "12px" }}
            />
            <select
              value={inviteRole}
              onChange={e => setInviteRole(e.target.value)}
              className="glass-input"
              style={{ fontSize: "12px", background: "#1a1a24" }}
            >
              {["Owner","Admin","Producer","Director","Editor","Translator","Voice Actor","Reviewer","Viewer"].map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <button onClick={handleInvite} className="glass-btn" style={{ fontSize: "12px" }}>
              Send Invitation
            </button>
          </div>

          {/* RBAC Role Matrix */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px", overflowY: "auto" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Enterprise Role Matrix</h3>
            {roles.map(role => (
              <div key={role.name} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", borderRadius: "6px", padding: "10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                  <span style={{ fontWeight: "700", fontSize: "13px" }}>{role.name}</span>
                  <span style={{ fontSize: "10px", color: "var(--accent-primary)" }}>Level {role.level}</span>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                  {role.permissions.map(p => (
                    <span key={p} style={{ fontSize: "9px", background: "rgba(0,136,255,0.1)", padding: "2px 6px", borderRadius: "3px", color: "var(--accent-primary)" }}>{p}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Presence Section */}
      {activeSection === "presence" && (
        <div className="glass-panel" style={{ padding: "20px", flex: 1, display: "flex", flexDirection: "column", gap: "15px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Active Collaborators</h3>
            <button onClick={loadPresence} className="glass-btn glass-btn-secondary" style={{ fontSize: "11px" }}>Refresh</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: "12px" }}>
            {activeUsers.length === 0 ? (
              <div style={{ padding: "30px", color: "var(--text-muted)", fontSize: "13px" }}>No active collaborators online.</div>
            ) : (
              activeUsers.map(user => (
                <div key={user.user_id} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", borderRadius: "6px", padding: "12px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                    <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981", boxShadow: "0 0 6px #10b981" }} />
                    <span style={{ fontWeight: "700", fontSize: "12px" }}>{user.email}</span>
                  </div>
                  <div style={{ fontSize: "10px", color: "var(--text-secondary)" }}>
                    {user.active_tab && <div>Tab: {user.active_tab}</div>}
                    {user.active_document && <div>Document: {user.active_document}</div>}
                    <div>Last seen: {user.last_seen}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Comments Section */}
      {activeSection === "comments" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 350px", gap: "20px", flex: 1, overflow: "hidden" }}>
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px", overflowY: "auto" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Comment Threads</h3>
            {comments.length === 0 ? (
              <div style={{ padding: "30px", color: "var(--text-muted)", fontSize: "13px" }}>No comments yet. Start a discussion!</div>
            ) : (
              comments.map(c => (
                <div key={c.id} style={{ background: c.resolved ? "rgba(16,185,129,0.05)" : "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", borderRadius: "6px", padding: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                    <span style={{ fontWeight: "700", fontSize: "12px" }}>{c.author}</span>
                    <span style={{ fontSize: "9px", color: c.resolved ? "var(--accent-success)" : "var(--text-muted)" }}>{c.resolved ? "RESOLVED" : c.target_type.toUpperCase()}</span>
                  </div>
                  <p style={{ fontSize: "12px", marginBottom: "4px" }}>{c.text}</p>
                  {c.mentions.length > 0 && (
                    <div style={{ fontSize: "10px", color: "var(--accent-primary)" }}>@{c.mentions.join(", @")}</div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* New Comment Form */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <h4 style={{ fontSize: "14px", fontWeight: "600" }}>New Comment</h4>
            <select value={commentTarget} onChange={e => setCommentTarget(e.target.value)} className="glass-input" style={{ fontSize: "11px", background: "#1a1a24" }}>
              <option value="screenplay">Screenplay</option>
              <option value="storyboard">Storyboard</option>
              <option value="subtitle">Subtitle</option>
              <option value="scene">Scene</option>
              <option value="timeline">Timeline</option>
            </select>
            <textarea
              placeholder="Write your comment..."
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
              className="glass-input"
              style={{ minHeight: "80px", fontSize: "12px" }}
            />
            <input
              type="text"
              placeholder="Mention users (comma-separated emails)..."
              value={commentMentions}
              onChange={e => setCommentMentions(e.target.value)}
              className="glass-input"
              style={{ fontSize: "11px" }}
            />
            <button onClick={handlePostComment} className="glass-btn" style={{ fontSize: "12px" }}>Post Comment</button>
          </div>
        </div>
      )}

      {/* Reviews Section */}
      {activeSection === "reviews" && (
        <div className="glass-panel" style={{ padding: "20px", flex: 1, display: "flex", flexDirection: "column", gap: "15px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Review & Approval Workflows</h3>
            <button onClick={handleSubmitReview} className="glass-btn" style={{ fontSize: "11px" }}>+ Request Review</button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", overflowY: "auto" }}>
            {reviews.length === 0 ? (
              <div style={{ padding: "30px", color: "var(--text-muted)", fontSize: "13px" }}>No review workflows active.</div>
            ) : (
              reviews.map(r => {
                let statusColor = "var(--text-muted)";
                if (r.status === "approved") statusColor = "var(--accent-success)";
                if (r.status === "rejected") statusColor = "var(--accent-error)";
                if (r.status === "pending") statusColor = "var(--accent-primary)";
                return (
                  <div key={r.id} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", borderRadius: "6px", padding: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <span style={{ fontWeight: "700", fontSize: "12px" }}>{r.target_type}/{r.target_id.substring(0, 8)}...</span>
                      <div style={{ fontSize: "10px", color: "var(--text-secondary)" }}>Submitted by: {r.submitted_by}</div>
                    </div>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: statusColor }}>{r.status.toUpperCase()}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Audit Log Section */}
      {activeSection === "audit" && (
        <div className="glass-panel" style={{ padding: "20px", flex: 1, display: "flex", flexDirection: "column", gap: "10px" }}>
          <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Enterprise Audit Logs</h3>
          <div style={{ flex: 1, background: "#050508", border: "1px solid var(--glass-border)", padding: "15px", borderRadius: "6px", fontFamily: "monospace", fontSize: "11px", overflowY: "auto" }}>
            {auditLogs.length === 0 ? (
              <div style={{ color: "var(--text-muted)" }}>No audit entries recorded yet.</div>
            ) : (
              auditLogs.map(entry => (
                <div key={entry.id} style={{ marginBottom: "6px", borderBottom: "1px solid rgba(255,255,255,0.03)", paddingBottom: "6px" }}>
                  <span style={{ color: "var(--accent-primary)" }}>[{entry.timestamp}]</span>{" "}
                  <span style={{ color: "var(--accent-success)" }}>{entry.action}</span>{" "}
                  <span style={{ color: "var(--text-secondary)" }}>by {entry.user}</span>{" "}
                  <span>— {entry.details}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
