"""
Enterprise Security Router — Sprint 28
Covers: RBAC, Organizations, Teams, OAuth, Sessions, API Keys,
        Secret Vault, Audit Logs, 2FA, Password Policy, Security Dashboard.
All data is in-memory (same pattern as analytics, cloud_infra, etc.).
Existing auth.py / models.py are NOT modified.
"""
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from services.orchestrator import models
from services.orchestrator.routes.auth import get_current_user
import uuid
from datetime import datetime, timezone

router = APIRouter(prefix="/security", tags=["Enterprise Security"])

# ─── Helpers ──────────────────────────────────────────────────────────────────

def _now() -> str:
    return datetime.now(timezone.utc).isoformat()

def _mask_key(key: str) -> str:
    """Return first 8 chars then stars."""
    return key[:8] + "..." + key[-4:] if len(key) > 12 else "****"

# ─── In-memory stores ─────────────────────────────────────────────────────────

# --- RBAC ----
roles: Dict[str, Dict[str, Any]] = {
    "role_owner": {
        "id": "role_owner", "name": "Owner", "description": "Full platform access",
        "permissions": ["*"],
        "created_at": "2026-01-01T00:00:00Z"
    },
    "role_admin": {
        "id": "role_admin", "name": "Admin", "description": "Administrative access without billing",
        "permissions": ["projects.*", "users.read", "users.invite", "plugins.*", "settings.*"],
        "created_at": "2026-01-01T00:00:00Z"
    },
    "role_editor": {
        "id": "role_editor", "name": "Editor", "description": "Create and edit projects",
        "permissions": ["projects.read", "projects.write", "assets.*", "voice.*", "storyboard.*"],
        "created_at": "2026-01-01T00:00:00Z"
    },
    "role_viewer": {
        "id": "role_viewer", "name": "Viewer", "description": "Read-only access",
        "permissions": ["projects.read", "assets.read"],
        "created_at": "2026-01-01T00:00:00Z"
    },
    "role_guest": {
        "id": "role_guest", "name": "Guest", "description": "Temporary limited access",
        "permissions": ["projects.read"],
        "created_at": "2026-01-01T00:00:00Z"
    },
}

user_role_assignments: List[Dict[str, Any]] = [
    {"user_email": "admin@filmai.com", "role_id": "role_owner", "assigned_at": "2026-01-01T00:00:00Z"},
    {"user_email": "editor@filmai.com", "role_id": "role_editor", "assigned_at": "2026-01-15T00:00:00Z"},
]

# --- Organizations & Teams ---
organizations: Dict[str, Dict[str, Any]] = {
    "org_filmai": {
        "id": "org_filmai", "name": "FilmAI Productions",
        "plan": "Enterprise", "member_count": 14,
        "created_at": "2026-01-01T00:00:00Z"
    }
}

teams: Dict[str, Dict[str, Any]] = {
    "team_vfx": {
        "id": "team_vfx", "org_id": "org_filmai", "name": "VFX Team",
        "role": "Editor", "member_count": 5, "created_at": "2026-02-01T00:00:00Z"
    },
    "team_directors": {
        "id": "team_directors", "org_id": "org_filmai", "name": "Directors",
        "role": "Admin", "member_count": 3, "created_at": "2026-02-01T00:00:00Z"
    },
}

# --- OAuth Providers ---
oauth_providers: Dict[str, Dict[str, Any]] = {
    "google": {
        "id": "google", "name": "Google", "enabled": True,
        "client_id": "google-oauth-client-id.apps.googleusercontent.com",
        "scopes": ["openid", "email", "profile"],
        "redirect_uri": "https://studio.filmai-platform.internal/auth/callback/google"
    },
    "github": {
        "id": "github", "name": "GitHub", "enabled": True,
        "client_id": "github-oauth-client-id",
        "scopes": ["read:user", "user:email"],
        "redirect_uri": "https://studio.filmai-platform.internal/auth/callback/github"
    },
    "microsoft": {
        "id": "microsoft", "name": "Microsoft", "enabled": False,
        "client_id": "microsoft-azure-ad-client-id",
        "scopes": ["openid", "email", "profile"],
        "redirect_uri": "https://studio.filmai-platform.internal/auth/callback/microsoft"
    },
}

# --- Sessions ---
active_sessions: Dict[str, Dict[str, Any]] = {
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
}

# --- API Keys ---
api_keys: Dict[str, Dict[str, Any]] = {
    "key_prod_01": {
        "id": "key_prod_01", "name": "Production Integration Key",
        "key_prefix": "fsk_prod_", "key_masked": "fsk_prod_...4f2a",
        "scopes": ["projects.read", "assets.read", "voice.*"],
        "created_at": "2026-06-01T00:00:00Z", "expires_at": "2027-06-01T00:00:00Z",
        "last_used": "2026-07-05T14:00:00Z", "status": "active"
    },
    "key_ci_01": {
        "id": "key_ci_01", "name": "CI/CD Pipeline Key",
        "key_prefix": "fsk_ci_", "key_masked": "fsk_ci_...9b3c",
        "scopes": ["projects.read", "renders.trigger"],
        "created_at": "2026-06-15T00:00:00Z", "expires_at": "2027-06-15T00:00:00Z",
        "last_used": "2026-07-04T22:00:00Z", "status": "active"
    },
}

# --- Secret Vault ---
vault_secrets: Dict[str, Dict[str, Any]] = {
    "OPENAI_API_KEY": {
        "name": "OPENAI_API_KEY", "environment": "production",
        "description": "OpenAI API key for GPT-4o access",
        "created_at": "2026-06-01T00:00:00Z", "updated_at": "2026-06-20T00:00:00Z",
        "_value": "sk-REDACTED"
    },
    "ELEVENLABS_API_KEY": {
        "name": "ELEVENLABS_API_KEY", "environment": "production",
        "description": "ElevenLabs TTS voice synthesis key",
        "created_at": "2026-06-01T00:00:00Z", "updated_at": "2026-06-01T00:00:00Z",
        "_value": "el-REDACTED"
    },
    "POSTGRES_PASSWORD": {
        "name": "POSTGRES_PASSWORD", "environment": "production",
        "description": "PostgreSQL cluster password",
        "created_at": "2026-05-01T00:00:00Z", "updated_at": "2026-05-01T00:00:00Z",
        "_value": "REDACTED"
    },
}

# --- Security Audit Logs ---
security_audit_logs: List[Dict[str, Any]] = [
    {"id": "log_01", "timestamp": "2026-07-05T08:00:00Z", "actor": "admin@filmai.com",
     "event": "USER_LOGIN_SUCCESS", "ip": "192.168.1.1", "device": "Chrome 126 / macOS", "severity": "info"},
    {"id": "log_02", "timestamp": "2026-07-05T08:05:00Z", "actor": "admin@filmai.com",
     "event": "API_KEY_CREATED", "ip": "192.168.1.1", "device": "Chrome 126 / macOS", "severity": "info"},
    {"id": "log_03", "timestamp": "2026-07-05T09:00:00Z", "actor": "unknown@hacker.com",
     "event": "LOGIN_FAILED_INVALID_PASSWORD", "ip": "45.33.32.156", "device": "Unknown", "severity": "warning"},
    {"id": "log_04", "timestamp": "2026-07-05T09:01:00Z", "actor": "unknown@hacker.com",
     "event": "LOGIN_FAILED_RATE_LIMITED", "ip": "45.33.32.156", "device": "Unknown", "severity": "critical"},
    {"id": "log_05", "timestamp": "2026-07-05T09:15:00Z", "actor": "editor@filmai.com",
     "event": "USER_LOGIN_SUCCESS", "ip": "10.0.0.45", "device": "Firefox 127 / Windows", "severity": "info"},
    {"id": "log_06", "timestamp": "2026-07-05T12:00:00Z", "actor": "admin@filmai.com",
     "event": "SECRET_VAULT_ACCESSED", "ip": "192.168.1.1", "device": "Chrome 126 / macOS", "severity": "info"},
    {"id": "log_07", "timestamp": "2026-07-05T14:00:00Z", "actor": "admin@filmai.com",
     "event": "ROLE_ASSIGNED", "ip": "192.168.1.1", "device": "Chrome 126 / macOS", "severity": "info"},
]

# --- Devices ---
registered_devices: Dict[str, Dict[str, Any]] = {
    "dev_01": {
        "id": "dev_01", "user_email": "admin@filmai.com",
        "device_name": "MacBook Pro 16 M3", "device_type": "desktop",
        "os": "macOS Sonoma 14.5", "browser": "Chrome 126",
        "ip_address": "192.168.1.1", "trusted": True,
        "registered_at": "2026-06-01T00:00:00Z", "last_seen": "2026-07-05T14:30:00Z"
    },
    "dev_02": {
        "id": "dev_02", "user_email": "editor@filmai.com",
        "device_name": "Dell XPS 15", "device_type": "desktop",
        "os": "Windows 11", "browser": "Firefox 127",
        "ip_address": "10.0.0.45", "trusted": True,
        "registered_at": "2026-06-15T00:00:00Z", "last_seen": "2026-07-05T14:45:00Z"
    },
}

# --- Login History ---
login_history: List[Dict[str, Any]] = [
    {"id": "lh_01", "user_email": "admin@filmai.com", "timestamp": "2026-07-05T08:00:00Z",
     "status": "success", "ip": "192.168.1.1", "location": "San Francisco, US", "method": "email"},
    {"id": "lh_02", "user_email": "unknown@hacker.com", "timestamp": "2026-07-05T09:00:00Z",
     "status": "failed", "ip": "45.33.32.156", "location": "Unknown", "method": "email"},
    {"id": "lh_03", "user_email": "editor@filmai.com", "timestamp": "2026-07-05T09:15:00Z",
     "status": "success", "ip": "10.0.0.45", "location": "London, UK", "method": "google_oauth"},
    {"id": "lh_04", "user_email": "admin@filmai.com", "timestamp": "2026-07-04T10:00:00Z",
     "status": "success", "ip": "192.168.1.1", "location": "San Francisco, US", "method": "email"},
]

# --- 2FA State ---
twofa_state: Dict[str, Dict[str, Any]] = {
    "admin@filmai.com": {"enabled": True, "method": "totp", "enrolled_at": "2026-06-01T00:00:00Z"},
    "editor@filmai.com": {"enabled": False, "method": None, "enrolled_at": None},
}

# --- Password Policy ---
password_policy: Dict[str, Any] = {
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
}

# ─── Schemas ─────────────────────────────────────────────────────────────────

class CreateRolePayload(BaseModel):
    name: str = Field(..., min_length=1, max_length=64)
    description: str = Field("", max_length=255)
    permissions: List[str] = Field(default_factory=list)

class AssignRolePayload(BaseModel):
    user_email: str = Field(..., min_length=1)

class CreateOrgPayload(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    plan: str = Field("Starter")

class CreateTeamPayload(BaseModel):
    org_id: str
    name: str = Field(..., min_length=1, max_length=128)
    role: str = Field("Editor")

class OAuthCallbackPayload(BaseModel):
    provider: str
    code: str = Field(..., min_length=1)
    state: Optional[str] = None

class GenerateAPIKeyPayload(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    scopes: List[str] = Field(default_factory=list)
    expires_days: int = Field(365, ge=1, le=3650)

class StoreSecretPayload(BaseModel):
    name: str = Field(..., min_length=1, pattern=r"^[A-Z0-9_]+$")
    value: str = Field(..., min_length=1)
    environment: str = Field("production")
    description: str = Field("", max_length=255)

class Enable2FAPayload(BaseModel):
    method: str = Field("totp")

class Verify2FAPayload(BaseModel):
    code: str = Field(..., min_length=6, max_length=8)

class UpdatePasswordPolicyPayload(BaseModel):
    min_length: Optional[int] = Field(None, ge=8, le=128)
    require_uppercase: Optional[bool] = None
    require_lowercase: Optional[bool] = None
    require_numbers: Optional[bool] = None
    require_symbols: Optional[bool] = None
    max_age_days: Optional[int] = Field(None, ge=1, le=365)
    prevent_reuse_count: Optional[int] = Field(None, ge=0, le=24)
    lockout_attempts: Optional[int] = Field(None, ge=3, le=20)
    lockout_duration_minutes: Optional[int] = Field(None, ge=1, le=1440)
    session_timeout_minutes: Optional[int] = Field(None, ge=5, le=10080)

# ─── RBAC Endpoints ───────────────────────────────────────────────────────────

@router.get("/rbac/roles")
async def list_roles(current_user: models.User = Depends(get_current_user)):
    """List all RBAC roles with their permission matrices."""
    return {"roles": list(roles.values()), "count": len(roles)}

@router.post("/rbac/roles", status_code=status.HTTP_201_CREATED)
async def create_role(
    payload: CreateRolePayload,
    current_user: models.User = Depends(get_current_user)
):
    """Create a new custom RBAC role."""
    role_id = f"role_{uuid.uuid4().hex[:8]}"
    new_role = {
        "id": role_id,
        "name": payload.name,
        "description": payload.description,
        "permissions": payload.permissions,
        "created_at": _now()
    }
    roles[role_id] = new_role
    _audit(current_user.email, "ROLE_CREATED", f"Created role '{payload.name}'")
    return {"status": "created", "role": new_role}

@router.post("/rbac/roles/{role_id}/assign")
async def assign_role(
    role_id: str,
    payload: AssignRolePayload,
    current_user: models.User = Depends(get_current_user)
):
    """Assign an RBAC role to a user."""
    if role_id not in roles:
        raise HTTPException(status_code=404, detail="Role not found")
    assignment = {
        "user_email": payload.user_email,
        "role_id": role_id,
        "assigned_at": _now()
    }
    user_role_assignments.append(assignment)
    _audit(current_user.email, "ROLE_ASSIGNED", f"Assigned role '{role_id}' to '{payload.user_email}'")
    return {"status": "assigned", "assignment": assignment}

@router.get("/rbac/assignments")
async def list_role_assignments(current_user: models.User = Depends(get_current_user)):
    """List all user-role assignments."""
    return {"assignments": user_role_assignments, "count": len(user_role_assignments)}

# ─── Organization & Team Endpoints ────────────────────────────────────────────

@router.get("/organizations")
async def list_organizations(current_user: models.User = Depends(get_current_user)):
    """List all organizations."""
    return {"organizations": list(organizations.values()), "count": len(organizations)}

@router.post("/organizations", status_code=status.HTTP_201_CREATED)
async def create_organization(
    payload: CreateOrgPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Create a new organization."""
    org_id = f"org_{uuid.uuid4().hex[:8]}"
    new_org = {
        "id": org_id, "name": payload.name,
        "plan": payload.plan, "member_count": 1,
        "created_at": _now()
    }
    organizations[org_id] = new_org
    _audit(current_user.email, "ORG_CREATED", f"Created organization '{payload.name}'")
    return {"status": "created", "organization": new_org}

@router.get("/teams")
async def list_teams(current_user: models.User = Depends(get_current_user)):
    """List all teams."""
    return {"teams": list(teams.values()), "count": len(teams)}

@router.post("/teams", status_code=status.HTTP_201_CREATED)
async def create_team(
    payload: CreateTeamPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Create a new team inside an organization."""
    if payload.org_id not in organizations:
        raise HTTPException(status_code=404, detail="Organization not found")
    team_id = f"team_{uuid.uuid4().hex[:8]}"
    new_team = {
        "id": team_id, "org_id": payload.org_id,
        "name": payload.name, "role": payload.role,
        "member_count": 0, "created_at": _now()
    }
    teams[team_id] = new_team
    _audit(current_user.email, "TEAM_CREATED", f"Created team '{payload.name}'")
    return {"status": "created", "team": new_team}

# ─── OAuth Endpoints ──────────────────────────────────────────────────────────

@router.get("/oauth/providers")
async def list_oauth_providers(current_user: models.User = Depends(get_current_user)):
    """List configured OAuth SSO providers (Google, GitHub, Microsoft)."""
    safe = {k: {kk: vv for kk, vv in v.items() if kk != "client_secret"}
            for k, v in oauth_providers.items()}
    return {"providers": list(safe.values()), "count": len(safe)}

@router.post("/oauth/callback")
async def oauth_callback(
    payload: OAuthCallbackPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Simulate OAuth provider authorization code exchange."""
    if payload.provider not in oauth_providers:
        raise HTTPException(status_code=400, detail=f"Unknown OAuth provider: {payload.provider}")
    provider = oauth_providers[payload.provider]
    if not provider["enabled"]:
        raise HTTPException(status_code=400, detail=f"OAuth provider '{payload.provider}' is not enabled")
    # Simulate token exchange
    simulated_token = {
        "provider": payload.provider,
        "access_token": f"sim_{payload.provider}_token_{uuid.uuid4().hex[:16]}",
        "id_token": f"sim_id_{uuid.uuid4().hex[:16]}",
        "expires_in": 3600,
        "user_email": f"oauth_user@{payload.provider}.com"
    }
    _audit(current_user.email, "OAUTH_LOGIN", f"OAuth login via {payload.provider}")
    return {"status": "authenticated", "token": simulated_token}

# ─── Session Endpoints ────────────────────────────────────────────────────────

@router.get("/sessions")
async def list_sessions(current_user: models.User = Depends(get_current_user)):
    """List all active user sessions."""
    return {"sessions": list(active_sessions.values()), "count": len(active_sessions)}

@router.delete("/sessions/{session_id}")
async def revoke_session(
    session_id: str,
    current_user: models.User = Depends(get_current_user)
):
    """Revoke an active session by ID."""
    if session_id not in active_sessions:
        raise HTTPException(status_code=404, detail="Session not found")
    revoked = active_sessions.pop(session_id)
    _audit(current_user.email, "SESSION_REVOKED", f"Revoked session {session_id} for {revoked['user_email']}")
    return {"status": "revoked", "session_id": session_id}

# ─── API Key Endpoints ────────────────────────────────────────────────────────

@router.get("/api-keys")
async def list_api_keys(current_user: models.User = Depends(get_current_user)):
    """List all API keys (values masked)."""
    safe_keys = [{k: v for k, v in key.items()} for key in api_keys.values()]
    return {"api_keys": safe_keys, "count": len(api_keys)}

@router.post("/api-keys", status_code=status.HTTP_201_CREATED)
async def generate_api_key(
    payload: GenerateAPIKeyPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Generate a new API key with specified scopes."""
    key_id = f"key_{uuid.uuid4().hex[:8]}"
    raw_key = f"fsk_{uuid.uuid4().hex}{uuid.uuid4().hex}"
    masked = _mask_key(raw_key)
    new_key = {
        "id": key_id,
        "name": payload.name,
        "key_prefix": raw_key[:8] + "_",
        "key_masked": masked,
        "scopes": payload.scopes,
        "created_at": _now(),
        "expires_at": None,
        "last_used": None,
        "status": "active"
    }
    api_keys[key_id] = new_key
    _audit(current_user.email, "API_KEY_CREATED", f"Generated API key '{payload.name}'")
    # Return the raw key ONCE at creation — not stored in plaintext
    return {"status": "created", "key_id": key_id, "api_key": raw_key, "masked": masked}

@router.delete("/api-keys/{key_id}")
async def revoke_api_key(
    key_id: str,
    current_user: models.User = Depends(get_current_user)
):
    """Permanently revoke an API key."""
    if key_id not in api_keys:
        raise HTTPException(status_code=404, detail="API key not found")
    revoked = api_keys.pop(key_id)
    _audit(current_user.email, "API_KEY_REVOKED", f"Revoked API key '{revoked['name']}'")
    return {"status": "revoked", "key_id": key_id}

# ─── Secret Vault Endpoints ───────────────────────────────────────────────────

@router.get("/vault/secrets")
async def list_vault_secrets(current_user: models.User = Depends(get_current_user)):
    """List vault secret keys (values never returned)."""
    safe = [
        {k: v for k, v in s.items() if k != "_value"}
        for s in vault_secrets.values()
    ]
    _audit(current_user.email, "SECRET_VAULT_ACCESSED", "Listed vault secrets")
    return {"secrets": safe, "count": len(safe)}

@router.post("/vault/secrets", status_code=status.HTTP_201_CREATED)
async def store_vault_secret(
    payload: StoreSecretPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Store or update a secret in the vault."""
    vault_secrets[payload.name] = {
        "name": payload.name,
        "environment": payload.environment,
        "description": payload.description,
        "created_at": vault_secrets.get(payload.name, {}).get("created_at", _now()),
        "updated_at": _now(),
        "_value": payload.value
    }
    _audit(current_user.email, "SECRET_STORED", f"Stored vault secret '{payload.name}'")
    return {"status": "stored", "name": payload.name, "environment": payload.environment}

@router.delete("/vault/secrets/{name}")
async def delete_vault_secret(
    name: str,
    current_user: models.User = Depends(get_current_user)
):
    """Delete a secret from the vault."""
    if name not in vault_secrets:
        raise HTTPException(status_code=404, detail="Secret not found")
    vault_secrets.pop(name)
    _audit(current_user.email, "SECRET_DELETED", f"Deleted vault secret '{name}'")
    return {"status": "deleted", "name": name}

# ─── Audit Log Endpoints ──────────────────────────────────────────────────────

@router.get("/audit-logs")
async def get_security_audit_logs(
    severity: Optional[str] = None,
    limit: int = 100,
    current_user: models.User = Depends(get_current_user)
):
    """Return the full security audit trail, optionally filtered by severity."""
    logs = security_audit_logs
    if severity:
        logs = [entry for entry in logs if entry.get("severity") == severity]
    return {"logs": logs[-limit:], "count": len(logs)}

@router.get("/activity")
async def get_activity_history(current_user: models.User = Depends(get_current_user)):
    """Return activity history for the current authenticated user."""
    user_logs = [entry for entry in security_audit_logs if entry.get("actor") == current_user.email]
    return {"activity": user_logs, "count": len(user_logs)}

# ─── Device Endpoints ─────────────────────────────────────────────────────────

@router.get("/devices")
async def list_devices(current_user: models.User = Depends(get_current_user)):
    """List all registered trusted devices."""
    return {"devices": list(registered_devices.values()), "count": len(registered_devices)}

@router.delete("/devices/{device_id}")
async def revoke_device(
    device_id: str,
    current_user: models.User = Depends(get_current_user)
):
    """Revoke trust for a registered device."""
    if device_id not in registered_devices:
        raise HTTPException(status_code=404, detail="Device not found")
    revoked = registered_devices.pop(device_id)
    _audit(current_user.email, "DEVICE_REVOKED", f"Revoked device '{revoked['device_name']}'")
    return {"status": "revoked", "device_id": device_id}

# ─── Login History Endpoint ───────────────────────────────────────────────────

@router.get("/login-history")
async def get_login_history(
    current_user: models.User = Depends(get_current_user),
    limit: int = 50
):
    """Return login history across all users."""
    return {"history": login_history[-limit:], "count": len(login_history)}

# ─── 2FA Endpoints ───────────────────────────────────────────────────────────

@router.get("/2fa/status")
async def get_2fa_status(current_user: models.User = Depends(get_current_user)):
    """Return 2FA enrollment status for current user."""
    state = twofa_state.get(current_user.email, {"enabled": False, "method": None, "enrolled_at": None})
    return {"email": current_user.email, **state}

@router.post("/2fa/enable")
async def enable_2fa(
    payload: Enable2FAPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Enable 2FA for the current user. Returns a TOTP provisioning URI."""
    totp_secret = f"TOTP{uuid.uuid4().hex[:24].upper()}"
    twofa_state[current_user.email] = {
        "enabled": True,
        "method": payload.method,
        "enrolled_at": _now(),
        "_totp_secret": totp_secret
    }
    _audit(current_user.email, "2FA_ENABLED", f"Enabled 2FA via {payload.method}")
    return {
        "status": "2fa_enabled",
        "method": payload.method,
        "totp_secret": totp_secret,
        "totp_uri": f"otpauth://totp/FilmAI:{current_user.email}?secret={totp_secret}&issuer=FilmAI+Studio"
    }

@router.post("/2fa/verify")
async def verify_2fa(
    payload: Verify2FAPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Verify a TOTP code for 2FA. In production this validates against the real TOTP algorithm."""
    state = twofa_state.get(current_user.email)
    if not state or not state.get("enabled"):
        raise HTTPException(status_code=400, detail="2FA is not enabled for this account")
    # Simulation: any 6-digit code is accepted in dev
    if not payload.code.isdigit() or len(payload.code) < 6:
        raise HTTPException(status_code=400, detail="Invalid TOTP code format")
    _audit(current_user.email, "2FA_VERIFIED", "TOTP code verified successfully")
    return {"status": "verified", "message": "2FA code accepted"}

# ─── Password Policy Endpoints ────────────────────────────────────────────────

@router.get("/password-policy")
async def get_password_policy(current_user: models.User = Depends(get_current_user)):
    """Return the current enterprise password policy configuration."""
    return {"policy": password_policy}

@router.put("/password-policy")
async def update_password_policy(
    payload: UpdatePasswordPolicyPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Update enterprise password policy settings."""
    updates = payload.model_dump(exclude_none=True)
    password_policy.update(updates)
    _audit(current_user.email, "PASSWORD_POLICY_UPDATED", f"Updated policy: {list(updates.keys())}")
    return {"status": "updated", "policy": password_policy}

# ─── Security Dashboard Endpoint ──────────────────────────────────────────────

@router.get("/dashboard")
async def get_security_dashboard(current_user: models.User = Depends(get_current_user)):
    """Return aggregated security KPIs for the Security Dashboard."""
    failed_logins = sum(1 for login_rec in login_history if login_rec["status"] == "failed")
    critical_events = sum(1 for entry in security_audit_logs if entry.get("severity") == "critical")
    warning_events = sum(1 for entry in security_audit_logs if entry.get("severity") == "warning")
    two_fa_enabled = sum(1 for s in twofa_state.values() if s.get("enabled"))
    two_fa_total = len(twofa_state)

    return {
        "kpis": {
            "active_sessions": len(active_sessions),
            "registered_devices": len(registered_devices),
            "active_api_keys": len(api_keys),
            "vault_secrets_count": len(vault_secrets),
            "total_roles": len(roles),
            "organizations_count": len(organizations),
            "teams_count": len(teams),
            "failed_logins_24h": failed_logins,
            "critical_security_events": critical_events,
            "warning_security_events": warning_events,
            "two_fa_enabled_users": two_fa_enabled,
            "two_fa_total_users": two_fa_total,
            "two_fa_adoption_pct": round(two_fa_enabled / max(two_fa_total, 1) * 100, 1),
            "oauth_providers_enabled": sum(1 for p in oauth_providers.values() if p["enabled"]),
        },
        "recent_critical_events": [
            entry for entry in security_audit_logs if entry.get("severity") in ("critical", "warning")
        ][-5:],
        "security_score": _compute_security_score(),
    }

# ─── Internal helpers ─────────────────────────────────────────────────────────

def _audit(actor: str, event: str, detail: str, severity: str = "info"):
    """Append a structured entry to the security audit trail."""
    security_audit_logs.append({
        "id": f"log_{uuid.uuid4().hex[:8]}",
        "timestamp": _now(),
        "actor": actor,
        "event": event,
        "detail": detail,
        "ip": "internal",
        "device": "system",
        "severity": severity
    })

def _compute_security_score() -> Dict[str, Any]:
    """Compute a simple security posture score (0-100)."""
    score = 100
    # Deduct for no 2FA coverage
    two_fa_pct = sum(1 for s in twofa_state.values() if s.get("enabled")) / max(len(twofa_state), 1)
    if two_fa_pct < 1.0:
        score -= int((1 - two_fa_pct) * 20)
    # Deduct for critical events
    critical = sum(1 for entry in security_audit_logs if entry.get("severity") == "critical")
    score -= min(critical * 5, 25)
    # Deduct for weak password policy
    if password_policy["min_length"] < 12:
        score -= 10
    score = max(score, 0)
    grade = "A" if score >= 90 else "B" if score >= 75 else "C" if score >= 60 else "D"
    return {"score": score, "grade": grade, "max": 100}
