"use client";

import React from "react";

type TabType = "dashboard" | "editor" | "translation" | "voice" | "workflows" | "workspace" | "plugins" | "admin" | "providers";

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
  workspaceName,
  credits,
  activeTab,
  setActiveTab,
  logout
}) => {
  return (
    <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "30px", borderBottom: "1px solid var(--glass-border)", paddingBottom: "20px" }} className="animate-fade-in">
      <div>
        <h1 style={{ fontSize: "24px", fontWeight: "700", letterSpacing: "-0.03em" }}>FilmAI Studio</h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "13px" }}>
          Tenant: {workspaceName || "Syncing..."} | Credits: {credits?.toFixed(1) ?? "0.0"} CR
        </p>
      </div>

      <nav style={{ display: "flex", flexWrap: "wrap", gap: "10px", maxWidth: "70%" }}>
        <button onClick={() => setActiveTab("dashboard")} className={`glass-btn ${activeTab === "dashboard" ? "" : "glass-btn-secondary"}`} style={{ padding: "6px 12px", fontSize: "12px" }}>Dashboard</button>
        <button onClick={() => setActiveTab("editor")} className={`glass-btn ${activeTab === "editor" ? "" : "glass-btn-secondary"}`} style={{ padding: "6px 12px", fontSize: "12px" }}>Video Editor</button>
        <button onClick={() => setActiveTab("translation")} className={`glass-btn ${activeTab === "translation" ? "" : "glass-btn-secondary"}`} style={{ padding: "6px 12px", fontSize: "12px" }}>Translation</button>
        <button onClick={() => setActiveTab("voice")} className={`glass-btn ${activeTab === "voice" ? "" : "glass-btn-secondary"}`} style={{ padding: "6px 12px", fontSize: "12px" }}>Voice Studio</button>
        <button onClick={() => setActiveTab("workflows")} className={`glass-btn ${activeTab === "workflows" ? "" : "glass-btn-secondary"}`} style={{ padding: "6px 12px", fontSize: "12px" }}>Workflows</button>
        <button onClick={() => setActiveTab("workspace")} className={`glass-btn ${activeTab === "workspace" ? "" : "glass-btn-secondary"}`} style={{ padding: "6px 12px", fontSize: "12px" }}>Team</button>
        <button onClick={() => setActiveTab("plugins")} className={`glass-btn ${activeTab === "plugins" ? "" : "glass-btn-secondary"}`} style={{ padding: "6px 12px", fontSize: "12px" }}>Plugins</button>
        <button onClick={() => setActiveTab("admin")} className={`glass-btn ${activeTab === "admin" ? "" : "glass-btn-secondary"}`} style={{ padding: "6px 12px", fontSize: "12px" }}>Admin</button>
        <button onClick={() => setActiveTab("providers")} className={`glass-btn ${activeTab === "providers" ? "" : "glass-btn-secondary"}`} style={{ padding: "6px 12px", fontSize: "12px" }}>AI Keys</button>
        <button onClick={logout} className="glass-btn glass-btn-secondary" style={{ padding: "6px 12px", fontSize: "12px", marginLeft: "10px" }}>Log Out</button>
      </nav>
    </header>
  );
};
