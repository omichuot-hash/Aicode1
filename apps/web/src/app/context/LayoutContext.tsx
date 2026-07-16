"use client";

import React, { createContext, useContext, useState } from "react";

export type TabType = 
  | "dashboard" | "editor" | "storyboard" | "script" | "characters" 
  | "translation" | "voice" | "workflows" | "workspace" | "plugins" 
  | "admin" | "providers" | "composer" | "collaboration" | "director" 
  | "render_farm" | "model_hub" | "asset_intelligence" | "training_center" 
  | "analytics" | "cloud_infra" | "security" | "marketplace" | "orchestrator";

interface LayoutContextType {
  theme: "dark";
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (val: boolean) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (val: boolean) => void;
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

export const LayoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<TabType>("dashboard");

  return (
    <LayoutContext.Provider value={{
      theme: "dark",
      sidebarCollapsed,
      setSidebarCollapsed,
      mobileMenuOpen,
      setMobileMenuOpen,
      activeTab,
      setActiveTab
    }}>
      {children}
    </LayoutContext.Provider>
  );
};

export const useLayout = () => {
  const context = useContext(LayoutContext);
  if (!context) {
    throw new Error("useLayout must be used within a LayoutProvider");
  }
  return context;
};
