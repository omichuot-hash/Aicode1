# Phase 0: Production & Security Hardening Execution Order

This execution order details the step-by-step security hardening tasks for the **FilmAI Studio Enterprise** API surface.

---

## 1. Execution Order & Steps

### Step 1: Standardize Role Casing across System [Hotfix]
* **Objective:** Align Pydantic schemas, ORMs, and PostgreSQL constraints to capitalized casing.
* **Target File:** `services/orchestrator/schemas.py`, `services/orchestrator/models.py`.
* **Tests:** API endpoint integration checks.

### Step 2: Implement Storage Workspace Authorization Guard [Hotfix]
* **Objective:** Close the BOLA / IDOR vulnerability in the virtual file directory tree query router.
* **Target File:** `services/orchestrator/routes/storage.py`.
* **Tests:** Add unit tests verifying non-members receive `403 Forbidden` on storage endpoints.

### Step 3: Sanitize and Restrict Upload Chunk File Delimiters [Hotfix]
* **Objective:** Sanitize path parameters in temporary file creation to block relative path traversals.
* **Target File:** `services/orchestrator/routes/storage.py`.
* **Tests:** Assert path traversal requests are safely rejected.

### Step 4: Externalize Key Management Decryption Keys [Sprint]
* **Objective:** Remove key parameters from configuration files.
* **Target File:** `services/orchestrator/config.py`.

---

## 2. Production Security Rating Target
* **Security Rating Before Remediation:** **6.0 (60%)**
* **Target Security Rating After Phase 0:** **9.5 (95%+)**
