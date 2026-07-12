"""
Integration tests for Sprint 28 — Enterprise Security router.
Tests cover: security dashboard, RBAC, organizations, teams, OAuth providers,
sessions, API keys, secret vault, audit logs, devices, login history, 2FA, password policy.
"""
import pytest
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.routes import security as sec_module

# ─── Auth override ─────────────────────────────────────────────────────────────

def _user_override():
    return models.User(
        id="user_test_security",
        email="sectest@filmai.com",
        role="Admin"
    )

# ─── Fixtures / Setup ──────────────────────────────────────────────────────────

def setup_function():
    """Reset mutated module state between tests."""
    # Restore original sessions
    sec_module.active_sessions.clear()
    sec_module.active_sessions.update({
        "sess_01": {
            "id": "sess_01", "user_email": "admin@filmai.com",
            "device": "Chrome 126 / macOS Sonoma", "ip_address": "192.168.1.1",
            "location": "San Francisco, US", "started_at": "2026-07-05T08:00:00Z",
            "last_active": "2026-07-05T14:30:00Z", "status": "active"
        },
        "sess_02": {
            "id": "sess_02", "user_email": "editor@filmai.com",
            "device": "Firefox 127 / Windows 11", "ip_address": "10.0.0.45",
            "location": "London, UK", "started_at": "2026-07-05T09:15:00Z",
            "last_active": "2026-07-05T14:45:00Z", "status": "active"
        },
    })
    # Restore original API keys
    sec_module.api_keys.clear()
    sec_module.api_keys.update({
        "key_prod_01": {
            "id": "key_prod_01", "name": "Production Integration Key",
            "key_prefix": "fsk_prod_", "key_masked": "fsk_prod_...4f2a",
            "scopes": ["projects.read", "assets.read", "voice.*"],
            "created_at": "2026-06-01T00:00:00Z", "expires_at": "2027-06-01T00:00:00Z",
            "last_used": "2026-07-05T14:00:00Z", "status": "active"
        },
    })
    # Restore vault
    sec_module.vault_secrets.clear()
    sec_module.vault_secrets.update({
        "OPENAI_API_KEY": {
            "name": "OPENAI_API_KEY", "environment": "production",
            "description": "OpenAI API key for GPT-4o access",
            "created_at": "2026-06-01T00:00:00Z", "updated_at": "2026-06-20T00:00:00Z",
            "_value": "sk-REDACTED"
        },
    })
    # Restore devices
    sec_module.registered_devices.clear()
    sec_module.registered_devices.update({
        "dev_01": {
            "id": "dev_01", "user_email": "admin@filmai.com",
            "device_name": "MacBook Pro 16 M3", "device_type": "desktop",
            "os": "macOS Sonoma 14.5", "browser": "Chrome 126",
            "ip_address": "192.168.1.1", "trusted": True,
            "registered_at": "2026-06-01T00:00:00Z", "last_seen": "2026-07-05T14:30:00Z"
        },
    })
    # Restore 2FA state
    sec_module.twofa_state.clear()
    sec_module.twofa_state.update({
        "admin@filmai.com": {"enabled": True, "method": "totp", "enrolled_at": "2026-06-01T00:00:00Z"},
        "editor@filmai.com": {"enabled": False, "method": None, "enrolled_at": None},
    })
    # Restore password policy
    sec_module.password_policy.clear()
    sec_module.password_policy.update({
        "min_length": 12,
        "require_uppercase": True,
        "require_lowercase": True,
        "require_numbers": True,
        "require_symbols": True,
        "max_age_days": 90,
        "prevent_reuse_count": 5,
        "lockout_attempts": 5,
        "lockout_duration_minutes": 30,
        "session_timeout_minutes": 480,
    })

# ─── Security Dashboard ────────────────────────────────────────────────────────

def test_security_dashboard_kpis():
    """GET /security/dashboard returns KPI dict and security score."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/security/dashboard")
        assert res.status_code == 200
        data = res.json()
        assert "kpis" in data
        assert "security_score" in data
        kpis = data["kpis"]
        assert "active_sessions" in kpis
        assert "active_api_keys" in kpis
        assert "vault_secrets_count" in kpis
        assert "two_fa_adoption_pct" in kpis
        assert "failed_logins_24h" in kpis
        assert data["security_score"]["grade"] in ("A", "B", "C", "D")
    finally:
        app.dependency_overrides.clear()

# ─── RBAC ─────────────────────────────────────────────────────────────────────

def test_list_rbac_roles():
    """GET /security/rbac/roles returns all roles."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/security/rbac/roles")
        assert res.status_code == 200
        data = res.json()
        assert data["count"] >= 5
        names = [r["name"] for r in data["roles"]]
        assert "Owner" in names
        assert "Admin" in names
        assert "Editor" in names
    finally:
        app.dependency_overrides.clear()

def test_create_custom_role():
    """POST /security/rbac/roles creates a new role."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/security/rbac/roles", json={
            "name": "Subtitle Specialist",
            "description": "Can only edit subtitles",
            "permissions": ["subtitles.read", "subtitles.write"]
        })
        assert res.status_code == 201
        data = res.json()
        assert data["status"] == "created"
        assert data["role"]["name"] == "Subtitle Specialist"
        assert "subtitles.write" in data["role"]["permissions"]
    finally:
        app.dependency_overrides.clear()

def test_assign_role_to_user():
    """POST /security/rbac/roles/{role_id}/assign assigns a role."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/security/rbac/roles/role_editor/assign", json={
            "user_email": "neweditor@filmai.com"
        })
        assert res.status_code == 200
        assert res.json()["status"] == "assigned"
        assert res.json()["assignment"]["user_email"] == "neweditor@filmai.com"
    finally:
        app.dependency_overrides.clear()

# ─── Organizations & Teams ────────────────────────────────────────────────────

def test_list_and_create_organization():
    """GET and POST /security/organizations."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # List
        res_list = client.get("/api/v1/security/organizations")
        assert res_list.status_code == 200
        assert res_list.json()["count"] >= 1

        # Create
        res_create = client.post("/api/v1/security/organizations", json={
            "name": "Test Studio Productions",
            "plan": "Pro"
        })
        assert res_create.status_code == 201
        assert res_create.json()["organization"]["name"] == "Test Studio Productions"
    finally:
        app.dependency_overrides.clear()

def test_list_and_create_team():
    """GET and POST /security/teams."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # List
        res_list = client.get("/api/v1/security/teams")
        assert res_list.status_code == 200
        assert res_list.json()["count"] >= 1

        # Create using existing org
        res_create = client.post("/api/v1/security/teams", json={
            "org_id": "org_filmai",
            "name": "Sound Design Team",
            "role": "Editor"
        })
        assert res_create.status_code == 201
        assert res_create.json()["team"]["name"] == "Sound Design Team"
    finally:
        app.dependency_overrides.clear()

# ─── OAuth Providers ──────────────────────────────────────────────────────────

def test_list_oauth_providers():
    """GET /security/oauth/providers returns provider list."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/security/oauth/providers")
        assert res.status_code == 200
        data = res.json()
        provider_ids = [p["id"] for p in data["providers"]]
        assert "google" in provider_ids
        assert "github" in provider_ids
        assert "microsoft" in provider_ids
    finally:
        app.dependency_overrides.clear()

def test_oauth_callback_simulation():
    """POST /security/oauth/callback simulates Google OAuth exchange."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/security/oauth/callback", json={
            "provider": "google",
            "code": "sim_auth_code_google_12345",
            "state": "csrf_state_token"
        })
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "authenticated"
        assert "access_token" in data["token"]
        assert data["token"]["provider"] == "google"
    finally:
        app.dependency_overrides.clear()

# ─── Sessions ─────────────────────────────────────────────────────────────────

def test_list_and_revoke_session():
    """GET /security/sessions and DELETE /security/sessions/{id}."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # List
        res_list = client.get("/api/v1/security/sessions")
        assert res_list.status_code == 200
        assert res_list.json()["count"] == 2

        # Revoke
        res_revoke = client.delete("/api/v1/security/sessions/sess_01")
        assert res_revoke.status_code == 200
        assert res_revoke.json()["status"] == "revoked"

        # Verify count decreased
        res_list2 = client.get("/api/v1/security/sessions")
        assert res_list2.json()["count"] == 1
    finally:
        app.dependency_overrides.clear()

# ─── API Keys ─────────────────────────────────────────────────────────────────

def test_generate_and_revoke_api_key():
    """POST /security/api-keys and DELETE /security/api-keys/{id}."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Generate
        res_gen = client.post("/api/v1/security/api-keys", json={
            "name": "Test Integration Key",
            "scopes": ["projects.read", "renders.trigger"],
            "expires_days": 365
        })
        assert res_gen.status_code == 201
        data = res_gen.json()
        assert data["status"] == "created"
        assert "api_key" in data
        assert data["api_key"].startswith("fsk_")

        key_id = data["key_id"]

        # Revoke
        res_revoke = client.delete(f"/api/v1/security/api-keys/{key_id}")
        assert res_revoke.status_code == 200
        assert res_revoke.json()["status"] == "revoked"
    finally:
        app.dependency_overrides.clear()

# ─── Secret Vault ─────────────────────────────────────────────────────────────

def test_vault_store_list_delete():
    """Store, list, and delete vault secrets."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Store
        res_store = client.post("/api/v1/security/vault/secrets", json={
            "name": "TEST_SECRET_KEY",
            "value": "super-secret-test-value",
            "environment": "staging",
            "description": "Test vault secret"
        })
        assert res_store.status_code == 201
        assert res_store.json()["status"] == "stored"
        assert res_store.json()["name"] == "TEST_SECRET_KEY"

        # List (values must NOT appear)
        res_list = client.get("/api/v1/security/vault/secrets")
        assert res_list.status_code == 200
        secret_names = [s["name"] for s in res_list.json()["secrets"]]
        assert "TEST_SECRET_KEY" in secret_names
        # Verify values are stripped
        for s in res_list.json()["secrets"]:
            assert "_value" not in s

        # Delete
        res_del = client.delete("/api/v1/security/vault/secrets/TEST_SECRET_KEY")
        assert res_del.status_code == 200
        assert res_del.json()["status"] == "deleted"
    finally:
        app.dependency_overrides.clear()

# ─── Audit Logs ───────────────────────────────────────────────────────────────

def test_audit_logs_listing_and_severity_filter():
    """GET /security/audit-logs and filter by severity."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # All logs
        res_all = client.get("/api/v1/security/audit-logs")
        assert res_all.status_code == 200
        assert res_all.json()["count"] >= 5

        # Filtered by critical
        res_crit = client.get("/api/v1/security/audit-logs?severity=critical")
        assert res_crit.status_code == 200
        for log in res_crit.json()["logs"]:
            assert log["severity"] == "critical"
    finally:
        app.dependency_overrides.clear()

# ─── Devices ──────────────────────────────────────────────────────────────────

def test_list_and_revoke_device():
    """GET /security/devices and DELETE /security/devices/{id}."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # List
        res_list = client.get("/api/v1/security/devices")
        assert res_list.status_code == 200
        assert res_list.json()["count"] == 1

        # Revoke
        res_revoke = client.delete("/api/v1/security/devices/dev_01")
        assert res_revoke.status_code == 200
        assert res_revoke.json()["status"] == "revoked"

        # Verify gone
        res_list2 = client.get("/api/v1/security/devices")
        assert res_list2.json()["count"] == 0
    finally:
        app.dependency_overrides.clear()

# ─── Login History ────────────────────────────────────────────────────────────

def test_login_history():
    """GET /security/login-history returns structured entries."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/security/login-history")
        assert res.status_code == 200
        data = res.json()
        assert data["count"] >= 3
        # Should have at least one failed login
        statuses = [e["status"] for e in data["history"]]
        assert "failed" in statuses
        assert "success" in statuses
    finally:
        app.dependency_overrides.clear()

# ─── 2FA ──────────────────────────────────────────────────────────────────────

def test_2fa_enable_and_verify():
    """POST /security/2fa/enable returns TOTP secret; verify accepts 6-digit code."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Enable
        res_enable = client.post("/api/v1/security/2fa/enable", json={"method": "totp"})
        assert res_enable.status_code == 200
        data = res_enable.json()
        assert data["status"] == "2fa_enabled"
        assert "totp_secret" in data
        assert "totp_uri" in data
        assert data["totp_uri"].startswith("otpauth://totp/")

        # Verify with valid 6-digit code
        res_verify = client.post("/api/v1/security/2fa/verify", json={"code": "123456"})
        assert res_verify.status_code == 200
        assert res_verify.json()["status"] == "verified"
    finally:
        app.dependency_overrides.clear()

def test_2fa_verify_invalid_code():
    """Verify that non-numeric or short codes are rejected."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override

    # First enable 2FA for the test user
    sec_module.twofa_state["sectest@filmai.com"] = {
        "enabled": True, "method": "totp", "enrolled_at": "2026-07-05T00:00:00Z"
    }
    try:
        res = client.post("/api/v1/security/2fa/verify", json={"code": "abc"})
        assert res.status_code in (400, 422)
    finally:
        app.dependency_overrides.clear()

# ─── Password Policy ──────────────────────────────────────────────────────────

def test_get_and_update_password_policy():
    """GET and PUT /security/password-policy."""
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Get
        res_get = client.get("/api/v1/security/password-policy")
        assert res_get.status_code == 200
        policy = res_get.json()["policy"]
        assert policy["min_length"] == 12
        assert policy["require_uppercase"] is True

        # Update
        res_put = client.put("/api/v1/security/password-policy", json={
            "min_length": 16,
            "lockout_attempts": 3,
            "max_age_days": 60
        })
        assert res_put.status_code == 200
        updated = res_put.json()["policy"]
        assert updated["min_length"] == 16
        assert updated["lockout_attempts"] == 3
        assert updated["max_age_days"] == 60
    finally:
        app.dependency_overrides.clear()
