# Security Changelog

This changelog records the remediation actions and audit history of the API security hardening branch.

---

## [1.0.0-security] - 2026-07-12

### Added
* Automated integration test suite validating WorkspaceAuditLog role constraints.
* Centralized security audit documentation under `docs/security/`.

### Planned
* Hardening filters for multi-tenant storage virtual directory lookup endpoints (`GET /api/v1/storage/nodes`).
* Path traversal protections inside storage chunk file merges.
