# Security Remediation Plan

This document organizes the planned security fixes into Hotfixes, Sprints, Milestones, and Releases to reach a production-ready score of **95%+**.

---

## 1. Hotfix (Immediate Security Alignment)

### SEC-01: Fix BOLA/IDOR in Storage Nodes API
* **Files:** [storage.py](file:///c:/Ai%20studio/services/orchestrator/routes/storage.py) (Lines 40–98)
* **Remediation:** Add `WorkspaceMember` authorization check verifying user belongs to the target workspace.
* **Effort:** 3 hours.
* **Status:** Open.

### SEC-02: Fix Path Traversal on Upload Chunk Merging
* **Files:** [storage.py](file:///c:/Ai%20studio/services/orchestrator/routes/storage.py) (Lines 101–160)
* **Remediation:** Enforce `os.path.basename` on `flow_identifier` and `filename` parameters.
* **Effort:** 2 hours.
* **Status:** Open.

### SEC-03: Align Role Casing Check Constraints
* **Files:** `InviteMember` Pydantic models and DB check constraints.
* **Remediation:** Align role definitions to match capitalized role checks.
* **Effort:** 2 hours.
* **Status:** Open.

---

## 2. Sprint (Short-Term Hardening)

### A. Centralized Multitenancy Guard
* **Remediation:** Create a generic dependency function validating workspace membership role authorization before accessing any workspace asset.
* **Effort:** 2 days.
* **Status:** Open.

### B. Implement Global API Rate Limiting
* **Remediation:** Integrate a Redis-backed rate limiter middleware.
* **Effort:** 1 day.
* **Status:** Open.
