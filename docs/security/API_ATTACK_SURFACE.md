# API Attack Surface Map

This document maps all entry points, REST endpoints, and background worker interfaces of the **FilmAI Studio Enterprise Platform** to assess access requirements and security exposures.

---

## 1. REST Endpoint Inventory

| Method | Route | Auth Required | Required Role | Workspace Scope | Request Schema | Rate Limit | Risk Level |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **POST** | `/api/v1/auth/register` | No | None | None | `UserRegister` | None | **High** |
| **POST** | `/api/v1/auth/login` | No | None | None | `UserLogin` | None | **High** |
| **POST** | `/api/v1/auth/refresh` | No | None | None | Query Params | None | **High** |
| **GET** | `/api/v1/auth/me` | Yes | None | None | None | None | **Low** |
| **GET** | `/api/v1/projects` | Yes | None | Member | None | None | **Low** |
| **POST** | `/api/v1/projects` | Yes | Owner/Admin/Editor | Workspace | `ProjectCreate` | None | **Medium** |
| **PUT** | `/api/v1/projects/{id}/settings`| Yes | Owner/Admin/Manager/Editor | Project | `ProjectCreate` | None | **Medium** |
| **POST** | `/api/v1/projects/{id}/assets` | Yes | Owner/Admin/Editor | Project | `MediaAssetCreate` | None | **High** |
| **POST** | `/api/v1/projects/{id}/storyboard/generate` | Yes | Owner/Admin/Editor | Project | `StoryboardGeneratePayload` | None | **High** |
| **POST** | `/api/v1/workspaces/{workspace_id}/invite` | Yes | Owner/Admin | Workspace | `InviteMember` | None | **Critical** (casing check bypass vulnerability) |
| **POST** | `/api/v1/workspaces/{workspace_id}/audit-logs` | Yes | Owner/Admin | Workspace | `WorkspaceAuditLogCreate` | None | **High** |
| **GET** | `/api/v1/workspaces/{workspace_id}/audit-logs` | Yes | Owner/Admin | Workspace | None | None | **High** |
| **GET** | `/api/v1/storage/nodes` | Yes | None (missing check) | Workspace (unchecked) | Query Params | None | **Critical** (IDOR/BOLA vulnerability) |
| **POST** | `/api/v1/storage/nodes` | Yes | None (missing check) | Workspace (unchecked) | `StorageNodeCreate` | None | **Critical** (IDOR/BOLA vulnerability) |
| **POST** | `/api/v1/storage/upload/chunk` | Yes | None (missing check) | Workspace (unchecked) | Multipart Form | None | **Critical** (IDOR/Path Traversal) |

---

## 2. Worker & Event-Driven Interfaces
* **Translation Queue Worker (`queue_worker.py`):** Operates on incoming background translation segments.
* **FFmpeg Render Stitcher:** Triggers server-side subprocess executions for media compiles.
