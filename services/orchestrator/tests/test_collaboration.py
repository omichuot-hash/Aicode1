import pytest
import uuid
from unittest.mock import AsyncMock, MagicMock
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.database import get_db
from services.orchestrator import models

# Clear collaboration module state between tests
from services.orchestrator.routes import collaboration

def _auth_override():
    return models.User(id="user_test", email="admin@filmai.com", role="Owner")

def setup_function():
    """Reset in-memory stores before each test."""
    collaboration.presence_registry.clear()
    collaboration.comment_threads.clear()
    collaboration.review_workflows.clear()
    collaboration.audit_logs.clear()
    collaboration.activity_timeline.clear()
    collaboration.file_locks.clear()
    collaboration.organizations.clear()
    collaboration.teams.clear()
    collaboration.departments.clear()
    collaboration.invitations.clear()
    collaboration.project_ownerships.clear()
    collaboration.version_histories.clear()
    collaboration.auto_saves.clear()

def test_collaboration_rbac_roles():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _auth_override
    try:
        # 1. List roles
        res = client.get("/api/v1/collaboration/roles")
        assert res.status_code == 200
        roles = res.json()["roles"]
        assert len(roles) == 9
        role_names = [r["name"] for r in roles]
        assert "Owner" in role_names
        assert "Viewer" in role_names

        # 2. Get specific role permissions
        res = client.get("/api/v1/collaboration/permissions/Director")
        assert res.status_code == 200
        assert "approve" in res.json()["permissions"]

        # 3. Check permission
        res = client.post("/api/v1/collaboration/check-permission?role=Viewer&action=edit")
        assert res.status_code == 200
        assert res.json()["allowed"] is False

        res = client.post("/api/v1/collaboration/check-permission?role=Editor&action=edit")
        assert res.status_code == 200
        assert res.json()["allowed"] is True
    finally:
        app.dependency_overrides.clear()

def test_collaboration_presence_and_comments():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _auth_override
    try:
        # 1. Update presence
        res = client.post("/api/v1/collaboration/presence/update", json={
            "cursor_position": {"line": 42, "col": 10},
            "active_tab": "screenplay",
            "active_document": "scene_001.fountain"
        })
        assert res.status_code == 200
        assert res.json()["active_users"] == 1

        # 2. List active users
        res = client.get("/api/v1/collaboration/presence/active")
        assert res.status_code == 200
        assert res.json()["active_users_count"] == 1

        # 3. Post comment with mentions
        res = client.post("/api/v1/collaboration/comments", json={
            "target_type": "screenplay",
            "target_id": "sp_001",
            "text": "Great dialogue in Scene 3!",
            "mentions": ["director@filmai.com"]
        })
        assert res.status_code == 201
        comment_id = res.json()["comment"]["id"]
        assert res.json()["notifications_sent"] == 1

        # 4. List comments for target
        res = client.get("/api/v1/collaboration/comments/screenplay/sp_001")
        assert res.status_code == 200
        assert res.json()["count"] == 1

        # 5. Resolve comment
        res = client.post(f"/api/v1/collaboration/comments/{comment_id}/resolve")
        assert res.status_code == 200
        assert res.json()["status"] == "resolved"
    finally:
        app.dependency_overrides.clear()

def test_collaboration_reviews_and_locks():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _auth_override
    try:
        # 1. Create review request
        res = client.post("/api/v1/collaboration/reviews", json={
            "target_type": "storyboard",
            "target_id": "sb_001",
            "status": "pending",
            "notes": "Ready for director review"
        })
        assert res.status_code == 201
        review_id = res.json()["id"]

        # 2. Approve review
        res = client.post(f"/api/v1/collaboration/reviews/{review_id}/approve?notes=Looks+great")
        assert res.status_code == 200
        assert res.json()["status"] == "approved"

        # 3. Acquire file lock
        res = client.post("/api/v1/collaboration/locks/acquire", json={
            "resource_type": "screenplay",
            "resource_id": "sp_001"
        })
        assert res.status_code == 201
        assert res.json()["status"] == "locked"

        # 4. List locks
        res = client.get("/api/v1/collaboration/locks")
        assert res.status_code == 200
        assert res.json()["count"] == 1

        # 5. Release lock
        res = client.post("/api/v1/collaboration/locks/release", json={
            "resource_type": "screenplay",
            "resource_id": "sp_001"
        })
        assert res.status_code == 200
        assert res.json()["status"] == "released"

        # 6. Audit logs should have entries
        res = client.get("/api/v1/collaboration/audit-logs")
        assert res.status_code == 200
        assert res.json()["total"] >= 3

        # 7. Activity timeline
        res = client.get("/api/v1/collaboration/activity")
        assert res.status_code == 200
        assert res.json()["total"] >= 3

        # 8. Notifications
        res = client.get("/api/v1/collaboration/notifications")
        assert res.status_code == 200
        assert "mentions" in res.json()
    finally:
        app.dependency_overrides.clear()

def test_collaboration_enterprise_structures():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _auth_override
    try:
        # 1. Create Organization
        res = client.post("/api/v1/collaboration/organizations", json={"name": "Acme Studios"})
        assert res.status_code == 201
        org_id = res.json()["id"]

        # 2. List Organizations
        res = client.get("/api/v1/collaboration/organizations")
        assert res.status_code == 200
        assert res.json()["count"] == 1

        # 3. Create Team
        res = client.post("/api/v1/collaboration/teams", json={"name": "VFX Team", "organization_id": org_id})
        assert res.status_code == 201
        team_id = res.json()["id"]

        # 4. List Teams
        res = client.get("/api/v1/collaboration/teams")
        assert res.status_code == 200
        assert res.json()["count"] == 1

        # 5. Create Department
        res = client.post("/api/v1/collaboration/departments", json={"name": "Post-production", "team_id": team_id})
        assert res.status_code == 201
        dept_id = res.json()["id"]

        # 6. List Departments
        res = client.get("/api/v1/collaboration/departments")
        assert res.status_code == 200
        assert res.json()["count"] == 1
    finally:
        app.dependency_overrides.clear()

def test_collaboration_invitations_and_ownership():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _auth_override
    try:
        # 1. Get Invitations
        res = client.get("/api/v1/collaboration/invitations")
        assert res.status_code == 200

        # 2. Respond to Invitation
        res = client.post("/api/v1/collaboration/invitations/invite_123/respond", json={"action": "accept"})
        assert res.status_code == 200
        assert res.json()["invitation"]["status"] == "accepted"

        # 3. Transfer Ownership
        res = client.post("/api/v1/collaboration/projects/proj_999/ownership", json={"new_owner_email": "newowner@filmai.com"})
        assert res.status_code == 200

        # 4. Get Project Ownership
        res = client.get("/api/v1/collaboration/projects/proj_999/ownership")
        assert res.status_code == 200
        assert res.json()["owner"] == "newowner@filmai.com"
    finally:
        app.dependency_overrides.clear()

def test_collaboration_autosave_history_cursors():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _auth_override
    try:
        # 1. Auto-save
        res = client.post("/api/v1/collaboration/auto-save", json={
            "resource_type": "screenplay",
            "resource_id": "sp_555",
            "content": "Scene 1: Introduction",
            "version": 1
        })
        assert res.status_code == 200
        assert res.json()["status"] == "saved"

        # 2. Conflict Resolution (Applied directly because version is current)
        res = client.post("/api/v1/collaboration/conflict-resolution/resolve", json={
            "resource_type": "screenplay",
            "resource_id": "sp_555",
            "client_version": 1,
            "client_content": "Scene 1: Introduction edited",
            "base_content": "Scene 1: Introduction"
        })
        assert res.status_code == 200
        assert res.json()["action"] == "applied_directly"

        # 3. Conflict Resolution (Conflict - server version is newer)
        res = client.post("/api/v1/collaboration/conflict-resolution/resolve", json={
            "resource_type": "screenplay",
            "resource_id": "sp_555",
            "client_version": 1,
            "client_content": "Scene 1: Conflicting edit",
            "base_content": "Scene 1: Introduction"
        })
        assert res.status_code == 200
        assert res.json()["action"] == "merged"

        # 4. Create Asset Version
        res = client.post("/api/v1/collaboration/assets/asset_111/versions?description=Draft+1&content=Initial+content")
        assert res.status_code == 200
        assert res.json()["version"] == 1

        # 5. Get Asset History
        res = client.get("/api/v1/collaboration/assets/asset_111/history")
        assert res.status_code == 200
        assert res.json()["count"] == 1

        # 6. Set presence registry coordinates and get live cursors
        res = client.post("/api/v1/collaboration/presence/update", json={
            "cursor_position": {"line": 10, "col": 5},
            "active_tab": "storyboard",
            "active_document": "story_board_main"
        })
        assert res.status_code == 200

        res = client.get("/api/v1/collaboration/presence/cursors")
        assert res.status_code == 200
        assert res.json()["count"] == 1
    finally:
        app.dependency_overrides.clear()

