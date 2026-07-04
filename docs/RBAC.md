# Enterprise Permissions & RBAC Specification

This document details the Role-Based Access Control (RBAC) and hierarchical permissions model for FilmAI Studio, managing access control across organizations, workspaces, and resources.

---

## 1. Permission Hierarchy Scopes

Permissions are resolved hierarchically from the Organization down to individual assets, allowing admins to configure granular access boundaries.

```
       +---------------------------------------------+
       |             Organization Scope              |
       |  (e.g., WarnerMedia - Billing & SSO Config) |
       +---------------------------------------------+
                              |
       +---------------------------------------------+
       |               Workspace Scope               |
       |  (e.g., Film Team A - Projects & Models)    |
       +---------------------------------------------+
                              |
       +---------------------------------------------+
       |                Project Scope                |
       |  (e.g., Promo Video 2026 - Canvas Editor)   |
       +---------------------------------------------+
```

1. **Organization Scope:** Core corporate tier managing billing, SSO parameters, API provider keys, and workspace directory mappings.
2. **Workspace Scope:** Mid-tier workspace grouping users, budgets, and storage allocations.
3. **Project Scope:** Resource tier containing scripts, storyboards, dialogue tracks, and video clips.

---

## 2. Platform Roles Definition

FilmAI Studio defines nine distinct user roles and API Key credentials:

1. **Owner:** Creator of the Organization. Holds absolute permission scopes, including tenant deletion, billing modifications, and contract management.
2. **Admin:** Admin of the Workspace. Manages user memberships, configures API integrations, reviews audits logs, and overrides locks.
3. **Manager:** Creative Director. Can create projects, assign characters, edit screenplay scripts, and trigger expensive rendering pipelines.
4. **Editor:** Video/Audio editor. Can modify visual assets on the timeline, split clips, and preview compositions. Cannot edit billing configurations or add team members.
5. **Translator:** Localization specialist. Scoped strictly to view scripts and write translated script dialogues. Cannot edit timelines or run voice synthesis tasks.
6. **Voice Actor:** Enrolls voice samples and records verification phrases. Access is limited to speaker consent pages.
7. **Reviewer:** Client or executive. View-only access to timeline tracks. Can write review comments and approve or reject human approval gates.
8. **Guest:** Freelancer or external partner. Access is restricted to specific shared projects.
9. **API Key (Machine-to-Machine):** Programmatic tokens used by external automation scripts, limited to read-write actions specified in the API key configuration.

---

## 3. Permissions Matrix

| Operations | Owner | Admin | Manager | Editor | Translator | Voice Actor | Reviewer | Guest | API Key |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Manage Billing & Tenancy** | Yes | No | No | No | No | No | No | No | No |
| **Manage Integrations & Keys** | Yes | Yes | No | No | No | No | No | No | No |
| **Invite & Remove Members** | Yes | Yes | No | No | No | No | No | No | No |
| **Configure API Budgets** | Yes | Yes | Yes | No | No | No | No | No | No |
| **Create & Delete Projects** | Yes | Yes | Yes | No | No | No | No | No | Scoped |
| **Modify Timeline Canvas** | Yes | Yes | Yes | Yes | No | No | No | No | Scoped |
| **Edit Screenplay Script** | Yes | Yes | Yes | Yes | No | No | No | No | Scoped |
| **Edit Script Translation** | Yes | Yes | Yes | Yes | Yes | No | No | No | Scoped |
| **Enroll Voice Clones** | Yes | Yes | Yes | No | No | Yes | No | No | No |
| **Trigger Video Renders** | Yes | Yes | Yes | Yes | No | No | No | No | Scoped |
| **Trigger Audio Synthesis** | Yes | Yes | Yes | Yes | Yes | No | No | No | Scoped |
| **Approve Human Gates** | Yes | Yes | Yes | No | No | No | Yes | No | No |
| **View Output Videos** | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Scoped |
| **Write Review Comments** | Yes | Yes | Yes | Yes | Yes | No | Yes | Yes | Scoped |

---

## 4. Permission Enforcements

Access rules are enforced across three system layers to protect data integrity:

### 4.1 API Gateway Middleware
The FastAPI orchestrator intercepts incoming HTTP requests, decodes the JWT access token, and checks the user's role against the required route permissions matrix.

```python
def require_permissions(action: str, resource: str):
    async def dependency(current_user: User = Depends(get_current_user)):
        rbac = resolve_rbac_permissions(current_user, resource)
        if not rbac.has_access(action):
            raise HTTPException(status_code=403, detail="Forbidden: Insufficient privileges.")
    return Depends(dependency)
```

### 4.2 Database Row-Level Query Scopes
Database queries are scoped to prevent users from accessing unauthorized workspace data:
```sql
SELECT * FROM projects 
WHERE workspace_id = :current_workspace_id 
  AND (is_public = true OR owner_id = :user_id OR :user_role IN ('Owner', 'Admin', 'Manager'));
```

### 4.3 UI Conditional Rendering
The Next.js client evaluates the user's permission scopes on page load, dynamically rendering or disabling buttons, inputs, and settings panels (e.g. disabling the "Stitch Movie" button for users with view-only Reviewer roles).
