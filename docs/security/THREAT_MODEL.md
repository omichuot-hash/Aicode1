# Threat Modeling & Risk Assessment

This threat model outlines scenarios using the **STRIDE** and **OWASP API Security Top 10** frameworks.

---

## 1. Threat Scenarios

### Threat 1: Anonymous Attacker Accessing Storage Files (IDOR / BOLA)
* **Entry Point:** `GET /api/v1/storage/nodes?workspace_id={id}`
* **Assets at Risk:** Confidential screenplay scripts, exported subtitles, video drafts, and multi-tenant credentials catalog.
* **Trust Boundary:** API boundary between the client router and database query execution.
* **Abuse Scenario:** Attacker queries storage nodes by sending random UUID workspace parameters. Since the API lacks workspace member validation, the router lists all documents.
* **Severity:** **Critical** (OWASP API1:2023 - Broken Object Level Authorization)
* **Mitigation:** Query `WorkspaceMember` before returning nodes to assert user belongs to workspace.

### Threat 2: Malicious Workspace Member Uploading Malformed Files (Path Traversal / Shell Injection)
* **Entry Point:** `POST /api/v1/storage/upload/chunk`
* **Assets at Risk:** Server filesystem integrity, configuration settings, and server environment variables.
* **Trust Boundary:** Storage router write boundary.
* **Abuse Scenario:** Attacker uploads a filename containing relative path delimiters (e.g. `../../etc/passwd`). The script merges chunks directly, overwriting files outside the upload directory.
* **Severity:** **Critical** (OWASP API8:2023 - Security Misconfiguration / Command Injection)
* **Mitigation:** Enforce random UUID storage names and canonicalize paths using absolute path checks.

### Threat 3: Workspace Member Invites Bypassing Constraints (Role Casing Crash)
* **Entry Point:** `POST /api/v1/workspaces/{workspace_id}/invite`
* **Assets at Risk:** Workspace availability.
* **Abuse Scenario:** A user invites a member with a lowercase role. The database crashes due to a check constraint mismatch, denying other requests and causing a local Denial of Service.
* **Severity:** **High** (OWASP API5:2023 - Broken Function Level Authorization)
* **Mitigation:** Unify checks and schemas to identical casing models.
