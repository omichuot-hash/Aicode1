# Security Test Report

This report defines the regression testing suites configured to prevent security vulnerabilities.

---

## 1. Automated Security Test Matrix

| Area | Test File | Test Case Description | Expected Result |
| :--- | :--- | :--- | :--- |
| **Authentication** | `test_security.py` | Missing access token payload on routes | `401 Unauthorized` |
| **Authorization** | `test_workspace_audit_logs.py` | Non-admin querying workspace audit logs | `403 Forbidden` |
| **IDOR / BOLA** | `test_storage_security.py` | Query storage nodes of unauthorized workspace | `403 Forbidden` |
| **Path Traversal** | `test_storage_security.py` | Upload chunk with relative directory tags | `400 Bad Request` or folder sanitization |

---

## 2. Regression Testing Strategy
* Run automated checks before pull requests are merged.
* Enforce 100% pass rate on all target authorization routes.
