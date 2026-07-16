"use client";

import React from "react";
import { WorkspaceHeader } from "./WorkspaceHeader";
import { DashboardHeader } from "./DashboardHeader";
import { useLayout } from "../context/LayoutContext";

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { sidebarCollapsed } = useLayout();

  return (
    <div 
      style={{
        display: "flex",
        minHeight: "100vh",
        background: "var(--bg-app)",
        color: "var(--text-primary)",
        position: "relative",
        overflow: "hidden"
      }}
    >
      {/* Sidebar (Left panel navigation) */}
      <WorkspaceHeader />

      {/* Main Content Layout (Top bar + Center pane + Right panel placeholder) */}
      <div 
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          minWidth: 0,
          position: "relative"
        }}
      >
        {/* Header (Breadcrumb, placeholders, profile) */}
        <DashboardHeader />

        {/* Dashboard Grid Shell */}
        <div 
          style={{
            display: "flex",
            flex: 1,
            position: "relative",
            overflow: "hidden"
          }}
        >
          {/* Main workspace center pane */}
          <main 
            style={{
              flex: 1,
              padding: "24px",
              overflowY: "auto",
              position: "relative"
            }}
          >
            {children}
          </main>

          {/* Right Panel Placeholder (for Inspector / properties panels in the future) */}
          <aside 
            className="desktop-only-pane"
            style={{
              width: "300px",
              borderLeft: "1px solid var(--border-default)",
              background: "rgba(10, 10, 14, 0.2)",
              backdropFilter: "blur(4px)",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "16px",
              overflowY: "auto"
            }}
          >
            <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Inspector Panel
            </div>
            <div style={{ flex: 1, border: "1px dashed var(--border-default)", borderRadius: "var(--radius-md)", display: "flex", alignItems: "center", justifyContent: "center", padding: "12px" }}>
              <span style={{ fontSize: "11px", color: "var(--text-muted)", textAlign: "center" }}>
                Select an asset or event block to inspect configuration.
              </span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
