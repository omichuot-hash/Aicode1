"use client";

import React from "react";

type TabType = 
  | "dashboard" | "editor" | "storyboard" | "script" | "characters" 
  | "translation" | "voice" | "workflows" | "workspace" | "plugins" 
  | "admin" | "providers" | "composer" | "collaboration" | "director" 
  | "render_farm" | "model_hub" | "asset_intelligence" | "training_center" 
  | "analytics" | "cloud_infra" | "security" | "marketplace" | "orchestrator";

interface WorkspaceHeaderProps {
  userEmail: string;
  userRole: string;
  workspaceName: string;
  credits: number;
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  logout: () => void;
}

export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  userEmail,
  userRole,
  workspaceName,
  credits,
  activeTab,
  setActiveTab,
  logout
}) => {
  // Define categories and items
  const categories = [
    {
      title: "Creative Workspace",
      items: [
        { id: "dashboard" as TabType, label: "Dashboard", icon: "📊" },
        { id: "script" as TabType, label: "Script Studio", icon: "✍️" },
        { id: "storyboard" as TabType, label: "Storyboard Studio", icon: "🎨" },
        { id: "composer" as TabType, label: "Scene Composer", icon: "🎬" },
        { id: "editor" as TabType, label: "Video Editor", icon: "✂️" },
      ]
    },
    {
      title: "AI Capabilities",
      items: [
        { id: "director" as TabType, label: "AI Director", icon: "🤖" },
        { id: "voice" as TabType, label: "Voice Studio", icon: "🎙️" },
        { id: "translation" as TabType, label: "Translation", icon: "🌐" },
        { id: "characters" as TabType, label: "Character Studio", icon: "👤" },
      ]
    },
    {
      title: "Infrastructure & Ops",
      items: [
        { id: "workflows" as TabType, label: "Workflows", icon: "⚙️" },
        { id: "render_farm" as TabType, label: "Render Farm", icon: "🖥️" },
        { id: "model_hub" as TabType, label: "Model Hub", icon: "🧠" },
        { id: "training_center" as TabType, label: "AI Training", icon: "🏋️" },
        { id: "asset_intelligence" as TabType, label: "Asset Intel", icon: "🔍" },
        { id: "orchestrator" as TabType, label: "AI Orchestration", icon: "📡" },
      ]
    },
    {
      title: "Management & Collab",
      items: [
        { id: "workspace" as TabType, label: "Team Workspace", icon: "👥" },
        { id: "plugins" as TabType, label: "Plugins", icon: "🔌" },
        { id: "providers" as TabType, label: "AI Keys", icon: "🔑" },
        { id: "marketplace" as TabType, label: "Marketplace", icon: "🏪" },
        { id: "analytics" as TabType, label: "Analytics", icon: "📈" },
        { id: "cloud_infra" as TabType, label: "Cloud Infra", icon: "☁️" },
        { id: "security" as TabType, label: "Security & Vault", icon: "🛡️" },
        { id: "collaboration" as TabType, label: "Collaboration", icon: "💬" },
        { id: "admin" as TabType, label: "Admin Settings", icon: "⚙️" },
      ]
    }
  ];

  return (
    <aside className="sidebar-nav">
      {/* Brand Header */}
      <div className="sidebar-header">
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 700, fontSize: "16px", color: "var(--text-primary)", letterSpacing: "-0.03em" }}>FilmAI Studio</span>
          <span style={{ fontSize: "11px", color: "var(--accent-primary)", fontWeight: 600 }}>Enterprise Platform</span>
        </div>
        <div className="badge badge-success" style={{ fontSize: "9px", padding: "2px 6px" }}>v1.0</div>
      </div>

      {/* Main Navigation Scroll Area */}
      <div className="sidebar-scroll">
        {categories.map((cat, idx) => (
          <div className="sidebar-group" key={idx}>
            <div className="sidebar-group-title">{cat.title}</div>
            {cat.items.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`sidebar-item ${activeTab === item.id ? "active" : ""}`}
              >
                <span style={{ fontSize: "15px" }}>{item.icon}</span>
                <span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.label}</span>
              </button>
            ))}
          </div>
        ))}
      </div>

      {/* Footer Profile & Credit Area */}
      <div className="sidebar-footer">
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 600 }}>Active Tenant</span>
            <span className="badge badge-success" style={{ fontSize: "9px", padding: "1px 5px", textTransform: "uppercase" }}>{userRole}</span>
          </div>
          <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {workspaceName || "Syncing..."}
          </span>
          <span style={{ fontSize: "11px", color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {userEmail}
          </span>
        </div>

        {/* Credit Progress Tracker */}
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "8px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: 600 }}>
            <span style={{ color: "var(--text-muted)" }}>Credits Balance</span>
            <span style={{ color: "var(--text-primary)" }}>{credits?.toFixed(1) ?? "0.0"} CR</span>
          </div>
          {/* Credit Bar */}
          <div style={{ height: "4px", width: "100%", background: "rgba(255,255,255,0.06)", borderRadius: "var(--radius-full)", overflow: "hidden" }}>
            <div 
              style={{ 
                height: "100%", 
                width: `${Math.min((credits / 100) * 100, 100)}%`, 
                background: "linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)",
                borderRadius: "var(--radius-full)" 
              }} 
            />
          </div>
        </div>

        <button 
          onClick={logout} 
          className="glass-btn glass-btn-secondary" 
          style={{ width: "100%", padding: "8px", fontSize: "12px", marginTop: "10px" }}
        >
          Sign Out
        </button>
      </div>
    </aside>
  );
};
