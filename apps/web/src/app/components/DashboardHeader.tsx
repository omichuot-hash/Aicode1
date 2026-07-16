"use client";

import React, { useState, useEffect } from "react";
import { useWorkspace } from "../context/WorkspaceContext";
import { useLayout } from "../context/LayoutContext";
import { useAuth } from "../auth-context";
import { CommandPalette } from "./CommandPalette";
import { 
  Bell, 
  Search, 
  ChevronRight, 
  Globe, 
  Layers, 
  HelpCircle, 
  Cpu, 
  User, 
  LogOut,
  Sliders,
  Menu
} from "lucide-react";

export const DashboardHeader: React.FC = () => {
  const { user, logout } = useAuth();
  const { activeWorkspaceName, selectedProject, activeLanguage, setActiveLanguage } = useWorkspace();
  const { setMobileMenuOpen, activeTab, setActiveTab } = useLayout();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setCmdPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <header 
      style={{
        height: "60px",
        borderBottom: "1px solid var(--border-default)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 24px",
        background: "rgba(10, 10, 14, 0.4)",
        backdropFilter: "blur(8px)",
        position: "sticky",
        top: 0,
        zIndex: 30,
        width: "100%"
      }}
    >
      {/* Left: Mobile Toggle & Breadcrumb */}
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <button 
          className="mobile-only-btn" 
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open menu"
          style={{ background: "none", border: "none", color: "var(--text-primary)", cursor: "pointer", display: "none" }}
        >
          <Menu size={20} />
        </button>

        <nav aria-label="Breadcrumb" style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: 500 }}>
          <span style={{ color: "var(--text-secondary)" }}>{activeWorkspaceName}</span>
          <ChevronRight size={12} style={{ color: "var(--text-muted)" }} />
          <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>
            {selectedProject ? selectedProject.name : "No Active Project"}
          </span>
          <ChevronRight size={12} style={{ color: "var(--text-muted)" }} />
          
          {/* Language Selector Breadcrumb */}
          <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "var(--accent-primary)", cursor: "pointer" }}>
            <Globe size={12} />
            <select
              value={activeLanguage}
              onChange={(e) => setActiveLanguage(e.target.value)}
              style={{
                background: "none",
                border: "none",
                color: "inherit",
                fontSize: "inherit",
                fontWeight: "inherit",
                cursor: "pointer",
                padding: 0,
                outline: "none"
              }}
            >
              <option value="en-US" style={{ background: "#0c0d12", color: "#fff" }}>English (US)</option>
              <option value="vi-VN" style={{ background: "#0c0d12", color: "#fff" }}>Vietnamese</option>
              <option value="zh-CN" style={{ background: "#0c0d12", color: "#fff" }}>Chinese (Simp)</option>
              <option value="es-ES" style={{ background: "#0c0d12", color: "#fff" }}>Spanish</option>
            </select>
          </div>
        </nav>
      </div>

      {/* Right: Placeholders & User Menu */}
      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
        
        {/* Provider placeholder */}
        <div 
          className="header-placeholder" 
          title="Active AI Provider Status"
          style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", color: "var(--text-muted)", border: "1px dashed var(--border-default)", padding: "4px 8px", borderRadius: "var(--radius-sm)" }}
        >
          <Cpu size={12} style={{ color: "var(--success)" }} />
          <span>Gemini 1.5 Pro</span>
        </div>

        {/* Prompt placeholder */}
        <div 
          className="header-placeholder" 
          title="Prompt Library Selector"
          style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", color: "var(--text-muted)", border: "1px dashed var(--border-default)", padding: "4px 8px", borderRadius: "var(--radius-sm)" }}
        >
          <Sliders size={12} />
          <span>Prompt: Cinematic v2</span>
        </div>

        {/* Search Bar Trigger */}
        <button 
          onClick={() => setCmdPaletteOpen(true)}
          aria-label="Open command palette"
          className="glass-btn"
          style={{ 
            position: "relative", 
            display: "flex", 
            alignItems: "center", 
            gap: "8px", 
            padding: "6px 12px", 
            fontSize: "12px", 
            borderRadius: "var(--radius-sm)", 
            border: "1px solid var(--border-default)", 
            background: "rgba(255,255,255,0.03)", 
            color: "var(--text-secondary)", 
            cursor: "pointer" 
          }}
        >
          <Search size={13} style={{ color: "var(--text-muted)" }} />
          <span>Search...</span>
          <kbd style={{ fontSize: "9px", background: "rgba(255,255,255,0.04)", border: "1px solid var(--border-default)", padding: "1px 4px", borderRadius: "3px", marginLeft: "4px", color: "var(--text-muted)" }}>
            ⌘K
          </kbd>
        </button>

        {/* Notification badge */}
        <div style={{ position: "relative" }}>
          <button 
            onClick={() => setNotificationOpen(!notificationOpen)}
            aria-label="View notifications"
            style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", position: "relative", display: "flex", padding: "4px" }}
          >
            <Bell size={18} />
            <span style={{ position: "absolute", top: "0", right: "0", width: "8px", height: "8px", background: "var(--error)", borderRadius: "50%" }} />
          </button>

          {notificationOpen && (
            <div 
              style={{
                position: "absolute",
                top: "32px",
                right: 0,
                width: "260px",
                background: "#0c0d12",
                border: "1px solid var(--border-default)",
                borderRadius: "var(--radius-md)",
                boxShadow: "var(--shadow-lg)",
                padding: "12px",
                zIndex: 50
              }}
            >
              <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-primary)", borderBottom: "1px solid var(--border-default)", paddingBottom: "6px", marginBottom: "6px" }}>
                Notifications
              </div>
              <div style={{ fontSize: "11px", color: "var(--text-secondary)", display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ padding: "4px 0" }}>⚡ Audio render job completed in 1.4s</div>
                <div style={{ padding: "4px 0" }}>🔑 Google API Preflight Check OK</div>
              </div>
            </div>
          )}
        </div>

        {/* User Menu */}
        <div style={{ position: "relative" }}>
          <button 
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            aria-label="User profile menu"
            style={{ 
              background: "rgba(255,255,255,0.03)", 
              border: "1px solid var(--border-default)", 
              color: "var(--text-primary)", 
              cursor: "pointer", 
              display: "flex", 
              alignItems: "center", 
              gap: "8px", 
              padding: "4px 8px", 
              borderRadius: "var(--radius-full)" 
            }}
          >
            <div style={{ width: "20px", height: "20px", borderRadius: "50%", background: "var(--accent-secondary)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: 700 }}>
              {user?.email ? user.email[0].toUpperCase() : "U"}
            </div>
            <span style={{ fontSize: "12px" }}>{user?.role || "User"}</span>
          </button>

          {userMenuOpen && (
            <div 
              style={{
                position: "absolute",
                top: "32px",
                right: 0,
                width: "180px",
                background: "#0c0d12",
                border: "1px solid var(--border-default)",
                borderRadius: "var(--radius-md)",
                boxShadow: "var(--shadow-lg)",
                padding: "6px 0",
                zIndex: 50
              }}
            >
              <div style={{ padding: "8px 12px", borderBottom: "1px solid var(--border-default)", fontSize: "11px", color: "var(--text-muted)" }}>
                Signed in as<br/>
                <strong style={{ color: "var(--text-primary)" }}>{user?.email}</strong>
              </div>
              <button 
                onClick={logout}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  width: "100%",
                  padding: "8px 12px",
                  background: "none",
                  border: "none",
                  color: "var(--error)",
                  fontSize: "12px",
                  textAlign: "left",
                  cursor: "pointer"
                }}
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
      <CommandPalette 
        isOpen={cmdPaletteOpen} 
        onClose={() => setCmdPaletteOpen(false)} 
        activeWorkspaceName={activeWorkspaceName} 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
      />
    </header>
  );
};
