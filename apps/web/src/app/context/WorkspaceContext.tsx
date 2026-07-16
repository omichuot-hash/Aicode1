"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { useAuth, api } from "../auth-context";

export interface Workspace {
  id: string;
  name: string;
}

export interface Project {
  id: string;
  workspace_id: string;
  name: string;
  description?: string;
  aspect_ratio: string;
  created_at: string;
}

interface WorkspaceContextType {
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  activeWorkspaceName: string;
  setActiveWorkspaceId: (id: string | null) => void;
  projects: Project[];
  selectedProject: Project | null;
  setSelectedProject: (proj: Project | null) => void;
  credits: number;
  userRole: string;
  activeLanguage: string;
  setActiveLanguage: (lang: string) => void;
  refreshWorkspaceData: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, activeWorkspaceId, setActiveWorkspaceId } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [credits, setCredits] = useState<number>(100.0);
  const [userRole, setUserRole] = useState<string>("Editor");
  const [activeLanguage, setActiveLanguage] = useState<string>("en-US");

  const refreshWorkspaceData = async () => {
    try {
      // Get workspaces
      const wsRes = await api.get("/workspaces").catch(() => ({ data: [] }));
      const wsData = wsRes.data.length ? wsRes.data : [
        { id: "ws_personal", name: "Personal Workspace" },
        { id: "ws_enterprise", name: "Enterprise Studio" }
      ];
      setWorkspaces(wsData);

      if (!activeWorkspaceId && wsData.length > 0) {
        setActiveWorkspaceId(wsData[0].id);
      }

      // Get projects
      const projRes = await api.get("/projects").catch(() => ({ data: [] }));
      setProjects(projRes.data);
      if (projRes.data.length > 0 && !selectedProject) {
        setSelectedProject(projRes.data[0]);
      }

      // Get credits
      const currentWorkspaceId = activeWorkspaceId || (wsData.length > 0 ? wsData[0].id : null);
      if (currentWorkspaceId && currentWorkspaceId !== "ws_personal" && currentWorkspaceId !== "ws_enterprise") {
        const summaryRes = await api.get(`/dashboard/summary?workspace_id=${currentWorkspaceId}`).catch(() => ({ data: { credits: 100.0 } }));
        setCredits(summaryRes.data.credits ?? 100.0);
      } else {
        setCredits(100.0);
      }
      
      if (user) {
        setUserRole(user.role || "Editor");
      }
    } catch (err) {
      console.error("Failed to load workspace data in context:", err);
    }
  };

  useEffect(() => {
    if (user) {
      refreshWorkspaceData();
    }
  }, [user, activeWorkspaceId]);

  const activeWorkspaceName = workspaces.find(w => w.id === activeWorkspaceId)?.name || "Default Workspace";

  return (
    <WorkspaceContext.Provider value={{
      workspaces,
      activeWorkspaceId,
      activeWorkspaceName,
      setActiveWorkspaceId,
      projects,
      selectedProject,
      setSelectedProject,
      credits,
      userRole,
      activeLanguage,
      setActiveLanguage,
      refreshWorkspaceData
    }}>
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return context;
};
