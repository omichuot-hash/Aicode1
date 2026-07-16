# Authorization Matrix

This document maps the RBAC roles and allowed permissions on resources within FilmAI Studio workspaces.

---

## 1. Role-Permissions Mapping

| Action / Permission | Owner | Admin | Producer | Director | Editor | Translator | Voice Actor | Reviewer | Viewer |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **manage_org** | Yes | No | No | No | No | No | No | No | No |
| **manage_team** | Yes | Yes | No | No | No | No | No | No | No |
| **manage_project** | Yes | Yes | Yes | Yes | No | No | No | No | No |
| **edit** | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No | No |
| **review** | Yes | Yes | Yes | Yes | No | No | No | Yes | No |
| **approve** | Yes | Yes | Yes | Yes | No | No | No | Yes | No |
| **comment** | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No |
| **view** | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| **delete** | Yes | Yes | No | No | No | No | No | No | No |
| **invite** | Yes | Yes | Yes | No | No | No | No | No | No |
| **audit** | Yes | Yes | No | No | No | No | No | No | No |

---

## 2. Enforcement Strategy
* **Client Interface:** Roles are fetched at startup and toggle visibility of editor actions.
* **Server Verification:** Authorization is checked at the API layer (e.g. `routes/projects.py`, `routes/enterprise.py`) based on the authenticated user's workspace membership role retrieved from the database.
