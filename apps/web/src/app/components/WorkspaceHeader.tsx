"use client";

import React, { useState, useEffect, useRef } from "react";
import { useLayout, TabType } from "../context/LayoutContext";
import { useWorkspace } from "../context/WorkspaceContext";
import { useAuth } from "../auth-context";
import {
  LayoutDashboard,
  FileText,
  Type,
  Globe,
  Settings,
  Users,
  Key,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  LogOut,
  FolderKanban,
  Cpu,
  Layers,
  Activity,
  UserCheck,
  Compass,
  Sliders,
  ShieldAlert,
  Menu,
  X
} from "lucide-react";

interface NavigationItem {
  id: TabType;
  label: string;
  icon: React.ComponentType<any>;
  roleRequired?: string;
}

export const WorkspaceHeader: React.FC = () => {
  const { logout, user } = useAuth();
  const {
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    activeTab,
    setActiveTab
  } = useLayout();

  const {
    workspaces,
    activeWorkspaceId,
    activeWorkspaceName,
    setActiveWorkspaceId,
    credits,
    userRole
  } = useWorkspace();

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const sidebarRef = useRef<HTMLDivElement>(null);

  const toggleGroupCollapse = (title: string) => {
    setCollapsedGroups(prev => ({ ...prev, [title]: !prev[title] }));
  };

  // Keyboard navigation support: Alt + 1/2/3/4 collapses/expands nav groups
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key >= "1" && e.key <= "4") {
        const groupIndex = parseInt(e.key) - 1;
        const targetGroup = navigationCategories[groupIndex];
        if (targetGroup) {
          toggleGroupCollapse(targetGroup.title);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const navigationCategories = [
    {
      title: "Workspace Pipeline",
      items: [
        { id: "dashboard" as TabType, label: "Dashboard", icon: LayoutDashboard },
        { id: "script" as TabType, label: "Projects & Script", icon: FileText },
        { id: "editor" as TabType, label: "Subtitle Studio", icon: Type },
        { id: "translation" as TabType, label: "Translation Jobs", icon: Globe },
      ] as NavigationItem[]
    },
    {
      title: "Knowledge & Prompts",
      items: [
        { id: "workflows" as TabType, label: "Prompt Library", icon: Sliders },
        { id: "composer" as TabType, label: "Translation Memory", icon: Compass },
        { id: "storyboard" as TabType, label: "Glossaries", icon: Layers },
        { id: "characters" as TabType, label: "Dictionary", icon: Cpu },
      ] as NavigationItem[]
    },
    {
      title: "Assets & Storage",
      items: [
        { id: "asset_intelligence" as TabType, label: "Storage Explorer", icon: FolderKanban },
        { id: "voice" as TabType, label: "Media Assets", icon: Activity },
      ] as NavigationItem[]
    },
    {
      title: "Settings & Insights",
      items: [
        { id: "providers" as TabType, label: "Providers Center", icon: Key },
        { id: "analytics" as TabType, label: "Analytics", icon: BarChart3 },
        { id: "workspace" as TabType, label: "Team Space", icon: Users },
        { id: "admin" as TabType, label: "Global Settings", icon: Settings, roleRequired: "admin" },
      ] as NavigationItem[]
    }
  ];

  // Helper to filter by role permission
  const checkRolePermission = (item: NavigationItem) => {
    if (!item.roleRequired) return true;
    if (!user) return false;
    return user.role?.toLowerCase() === item.roleRequired.toLowerCase();
  };

  const sidebarContent = (
    <>
      {/* Brand Header */}
      <div className="sidebar-header" style={{ display: "flex", flexDirection: "column", gap: "8px", borderBottom: "1px solid var(--border-default)", paddingBottom: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
          <div style={{ display: "flex", flexDirection: "column", opacity: sidebarCollapsed ? 0 : 1, transition: "opacity var(--transition-fast)" }}>
            <span style={{ fontWeight: 700, fontSize: "16px", color: "var(--text-primary)", letterSpacing: "-0.03em" }}>FilmAI Studio</span>
            <span style={{ fontSize: "11px", color: "var(--accent-primary)", fontWeight: 600 }}>Enterprise Platform</span>
          </div>
          {!sidebarCollapsed && <div className="badge badge-success" style={{ fontSize: "9px", padding: "2px 6px" }}>v1.0</div>}
          
          {/* Mobile Drawer Close Button */}
          <button 
            className="mobile-only-btn" 
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
            style={{ display: "none", background: "none", border: "none", color: "var(--text-primary)" }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Workspace Switcher Selector */}
        {!sidebarCollapsed && (
          <div style={{ width: "100%", marginTop: "4px" }}>
            <label style={{ fontSize: "10px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", display: "block", marginBottom: "4px" }}>
              Active Workspace
            </label>
            <select
              value={activeWorkspaceId || ""}
              onChange={(e) => setActiveWorkspaceId(e.target.value)}
              className="glass-input"
              style={{ padding: "8px", width: "100%", background: "rgba(255,255,255,0.03)", borderColor: "var(--border-default)", cursor: "pointer", borderRadius: "var(--radius-sm)", color: "var(--text-primary)" }}
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id} style={{ background: "#0c0d12", color: "var(--text-primary)" }}>
                  {ws.name}
                </option>
              ))}
              {workspaces.length === 0 && (
                <option value="" style={{ background: "#0c0d12" }}>
                  {activeWorkspaceName || "Loading..."}
                </option>
              )}
            </select>
          </div>
        )}
      </div>

      {/* Main Navigation Scroll Area */}
      <div className="sidebar-scroll" style={{ padding: "12px 0", flex: 1, overflowY: "auto" }}>
        {navigationCategories.map((cat, idx) => {
          const isCollapsed = collapsedGroups[cat.title];
          const hasVisibleItems = cat.items.some(checkRolePermission);
          if (!hasVisibleItems) return null;

          return (
            <div className="sidebar-group" key={idx} style={{ marginBottom: "16px" }}>
              {!sidebarCollapsed && (
                <div 
                  className="sidebar-group-title" 
                  onClick={() => toggleGroupCollapse(cat.title)}
                  style={{ cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", userSelect: "none", fontSize: "11px", fontWeight: 600, color: "var(--text-muted)", padding: "4px 8px" }}
                >
                  <span>{cat.title}</span>
                  <span style={{ fontSize: "9px" }}>{isCollapsed ? "＋" : "－"}</span>
                </div>
              )}
              {(!isCollapsed || sidebarCollapsed) && (
                <div style={{ display: "flex", flexDirection: "column", gap: "2px", marginTop: "4px" }}>
                  {cat.items.filter(checkRolePermission).map((item) => {
                    const IconComponent = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setActiveTab(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`sidebar-item ${activeTab === item.id ? "active" : ""}`}
                        style={{ 
                          display: "flex", 
                          alignItems: "center", 
                          gap: "10px", 
                          width: "100%", 
                          padding: "8px 12px", 
                          background: activeTab === item.id ? "rgba(59, 130, 246, 0.1)" : "transparent",
                          border: "none",
                          borderLeft: activeTab === item.id ? "2px solid var(--accent-primary)" : "2px solid transparent",
                          color: activeTab === item.id ? "var(--text-primary)" : "var(--text-secondary)",
                          textAlign: "left",
                          cursor: "pointer",
                          borderRadius: "var(--radius-xs)",
                          transition: "var(--transition-fast)" 
                        }}
                        title={sidebarCollapsed ? item.label : undefined}
                      >
                        <IconComponent className="nav-icon" style={{ width: "16px", height: "16px" }} />
                        {!sidebarCollapsed && <span style={{ flex: 1, fontSize: "13px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Profile & Credit Area */}
      <div className="sidebar-footer" style={{ borderTop: "1px solid var(--border-default)", paddingTop: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
        {!sidebarCollapsed && (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 600 }}>Active Role</span>
                <span className="badge badge-success" style={{ fontSize: "9px", padding: "1px 5px", textTransform: "uppercase" }}>{userRole}</span>
              </div>
              <span style={{ fontSize: "11px", color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {user?.email || "syncing..."}
              </span>
            </div>

            {/* Credit Progress Tracker */}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: 600 }}>
                <span style={{ color: "var(--text-muted)" }}>Credits Balance</span>
                <span style={{ color: "var(--text-primary)" }}>{credits?.toFixed(1) ?? "0.0"} CR</span>
              </div>
              <div style={{ height: "4px", width: "100%", background: "rgba(255,255,255,0.06)", borderRadius: "var(--radius-full)", overflow: "hidden" }}>
                <div 
                  style={{ 
                    height: "100%", 
                    width: `${Math.min((credits / 100) * 100, 100)}%`, 
                    background: "linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)",
                    borderRadius: "var(--radius-full)" 
                  }} 
                  title={`${credits?.toFixed(1) ?? "0.0"} Credits remaining`}
                />
              </div>
            </div>
          </>
        )}

        {/* Toggle Collapse Button */}
        <button 
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="desktop-only-btn glass-btn"
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          style={{ width: "100%", display: "flex", justifyContent: "center", alignItems: "center", padding: "6px", borderRadius: "var(--radius-sm)", background: "rgba(255, 255, 255, 0.02)", border: "1px solid var(--border-default)", color: "var(--text-secondary)", cursor: "pointer" }}
        >
          {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>

        {/* Sign Out Button */}
        <button 
          onClick={logout} 
          className="glass-btn" 
          aria-label="Sign out"
          style={{ width: "100%", display: "flex", gap: "8px", justifyContent: "center", alignItems: "center", padding: "8px", fontSize: "12px", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-default)", background: "rgba(244, 63, 94, 0.05)", color: "var(--error)", cursor: "pointer" }}
        >
          <LogOut size={14} />
          {!sidebarCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Sidebar Layout */}
      <aside 
        ref={sidebarRef}
        className="sidebar-nav" 
        style={{ 
          borderRight: "1px solid var(--border-default)", 
          width: sidebarCollapsed ? "64px" : "240px", 
          transition: "width var(--transition-default)",
          display: "flex",
          flexDirection: "column",
          height: "100vh",
          padding: "16px",
          background: "var(--bg-panel)",
          backdropFilter: "blur(12px)",
          position: "sticky",
          top: 0,
          zIndex: 40
        }}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Menu Backdrop */}
      {mobileMenuOpen && (
        <div 
          onClick={() => setMobileMenuOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.5)",
            backdropFilter: "blur(4px)",
            zIndex: 90
          }}
        />
      )}

      {/* Mobile Drawer Drawer Panel */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          bottom: 0,
          width: "240px",
          background: "#0c0d12",
          zIndex: 100,
          transform: mobileMenuOpen ? "translateX(0)" : "translateX(-100%)",
          transition: "transform var(--transition-default)",
          display: "flex",
          flexDirection: "column",
          padding: "16px",
          borderRight: "1px solid var(--border-default)"
        }}
      >
        {sidebarContent}
      </div>
    </>
  );
};
