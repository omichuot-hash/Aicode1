/**
 * api-client.ts — Typed API client for FilmAI Studio Orchestrator
 *
 * Centralizes all backend API calls with proper TypeScript types.
 * Always use this module instead of calling `api` directly from components.
 *
 * Usage:
 *   import { projectsApi, translationApi, healthApi } from "@/app/utils/api-client";
 *   const projects = await projectsApi.list(workspaceId);
 */

import { api } from "../auth-context";
import type { AxiosResponse } from "axios";

// ── Generic helpers ─────────────────────────────────────────────────────────

function unwrap<T>(res: AxiosResponse<T>): T {
  return res.data;
}

// ── Shared types ────────────────────────────────────────────────────────────

export interface ApiError {
  error_code: string;
  message: string;
  request_id: string;
  details?: unknown;
}

export interface Project {
  id: string;
  workspace_id: string;
  name: string;
  description?: string;
  aspect_ratio: string;
  created_at: string;
}

export interface Scene {
  id: string;
  project_id: string;
  scene_number: number;
  title: string;
  setting?: string;
  location?: string;
  time_of_day?: string;
  created_at: string;
  updated_at: string;
}

export interface DashboardSummary {
  workspace_name: string;
  credits: number;
  total_projects: number;
  active_jobs_count: number;
  completed_jobs_count: number;
}

export interface TranslationJob {
  id: string;
  track_id: string;
  provider_id?: string;
  status: string;
  progress: number;
  created_at: string;
  updated_at: string;
}

export interface PromptTemplate {
  id: string;
  workspace_id: string;
  name: string;
  category: string;
  prompt_text: string;
  version: number;
  variables?: string[];
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StorageNode {
  id: string;
  workspace_id: string;
  parent_id?: string;
  name: string;
  type: "folder" | "file";
  file_path?: string;
  file_size_bytes: number;
  mime_type?: string;
  created_at: string;
}

export interface HealthStatus {
  status: "healthy" | "degraded";
  version: string;
  uptime_seconds: number;
  timestamp: string;
  database: { status: string; latency_ms: number };
  queue_broker: {
    active_tasks_enqueued: number;
    completed_count: number;
    failed_count: number;
    dlq_count: number;
  };
  resources: {
    disk_free_gb: number;
    disk_usage_pct: number;
    memory_usage_pct: number;
    memory_available_gb: number;
  };
}

// ── Projects API ────────────────────────────────────────────────────────────

export const projectsApi = {
  list: (workspaceId: string): Promise<Project[]> =>
    api.get(`/projects?workspace_id=${workspaceId}`).then(unwrap),

  create: (
    workspaceId: string,
    payload: { name: string; description?: string; aspect_ratio?: string }
  ): Promise<Project> =>
    api.post(`/projects?workspace_id=${workspaceId}`, payload).then(unwrap),

  get: (projectId: string): Promise<Project> =>
    api.get(`/projects/${projectId}`).then(unwrap),

  delete: (projectId: string): Promise<void> =>
    api.delete(`/projects/${projectId}`).then(unwrap),
};

// ── Scenes API ──────────────────────────────────────────────────────────────

export const scenesApi = {
  list: (projectId: string): Promise<Scene[]> =>
    api.get(`/projects/${projectId}/scenes`).then(unwrap),

  create: (
    projectId: string,
    payload: {
      scene_number: number;
      title: string;
      setting?: string;
      location?: string;
      time_of_day?: string;
    }
  ): Promise<Scene> =>
    api.post(`/projects/${projectId}/scenes`, payload).then(unwrap),

  get: (projectId: string, sceneId: string): Promise<Scene> =>
    api.get(`/projects/${projectId}/scenes/${sceneId}`).then(unwrap),

  update: (
    projectId: string,
    sceneId: string,
    payload: Partial<{
      scene_number: number;
      title: string;
      setting: string;
      location: string;
      time_of_day: string;
    }>
  ): Promise<Scene> =>
    api.patch(`/projects/${projectId}/scenes/${sceneId}`, payload).then(unwrap),

  delete: (projectId: string, sceneId: string): Promise<void> =>
    api.delete(`/projects/${projectId}/scenes/${sceneId}`).then(unwrap),
};

// ── Dashboard API ───────────────────────────────────────────────────────────

export const dashboardApi = {
  summary: (workspaceId: string): Promise<DashboardSummary> =>
    api.get(`/dashboard/summary?workspace_id=${workspaceId}`).then(unwrap),
};

// ── Translation Jobs API ────────────────────────────────────────────────────

export const translationJobsApi = {
  list: (workspaceId: string): Promise<TranslationJob[]> =>
    api.get(`/translation-jobs?workspace_id=${workspaceId}`).then(unwrap),

  get: (jobId: string): Promise<TranslationJob> =>
    api.get(`/translation-jobs/${jobId}`).then(unwrap),

  create: (payload: {
    subtitle_id: string;
    workspace_id: string;
    provider?: string;
    model?: string;
    prompt_profile?: string;
  }): Promise<TranslationJob> =>
    api.post("/translation-jobs", payload).then(unwrap),
};

// ── Prompt Library API ──────────────────────────────────────────────────────

export const promptLibraryApi = {
  list: (workspaceId: string, category?: string): Promise<PromptTemplate[]> => {
    const params = new URLSearchParams({ workspace_id: workspaceId });
    if (category) params.set("category", category);
    return api.get(`/prompt-library?${params}`).then(unwrap);
  },

  create: (payload: {
    workspace_id: string;
    name: string;
    category: string;
    prompt_text: string;
    variables?: string[];
  }): Promise<PromptTemplate> =>
    api.post("/prompt-library", payload).then(unwrap),

  update: (
    templateId: string,
    payload: Partial<{
      name: string;
      prompt_text: string;
      is_default: boolean;
      is_active: boolean;
    }>
  ): Promise<PromptTemplate> =>
    api.patch(`/prompt-library/${templateId}`, payload).then(unwrap),

  clone: (templateId: string, targetWorkspaceId: string): Promise<PromptTemplate> =>
    api
      .post(
        `/prompt-library/${templateId}/clone?target_workspace_id=${targetWorkspaceId}`
      )
      .then(unwrap),

  delete: (templateId: string): Promise<void> =>
    api.delete(`/prompt-library/${templateId}`).then(unwrap),
};

// ── Storage API ─────────────────────────────────────────────────────────────

export const storageApi = {
  list: (workspaceId: string, parentId?: string): Promise<StorageNode[]> => {
    const params = new URLSearchParams({ workspace_id: workspaceId });
    if (parentId) params.set("parent_id", parentId);
    return api.get(`/storage?${params}`).then(unwrap);
  },

  quota: (workspaceId: string) =>
    api.get(`/storage/quota?workspace_id=${workspaceId}`).then(unwrap),
};

// ── Health API ──────────────────────────────────────────────────────────────

export const healthApi = {
  status: (): Promise<HealthStatus> => api.get("/health").then(unwrap),
  ready: () => api.get("/health/ready").then(unwrap),
};
