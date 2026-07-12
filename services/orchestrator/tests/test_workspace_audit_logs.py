import pytest
import uuid
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, MagicMock

from services.orchestrator.main import app
from services.orchestrator.database import get_db
from services.orchestrator import models, schemas
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.repositories.workspace_audit_log import WorkspaceAuditLogRepository
from services.orchestrator.services.workspace_audit_log import WorkspaceAuditLogService

client = TestClient(app)

# ─────────────────────────────────────────────────────────────────
# Mocks & Overrides Setup
# ─────────────────────────────────────────────────────────────────

def _auth_override():
    return models.User(id=uuid.UUID("11111111-1111-1111-1111-111111111111"), email="admin@filmai.local", role="editor")

@pytest.fixture
def mock_db():
    db = AsyncMock()
    db.add = MagicMock()
    db.commit = AsyncMock()
    db.refresh = AsyncMock()
    
    # Setup state dictionary
    state = {
        "logs": [],
        "memberships": []
    }
    
    async def mock_execute(query):
        mock_result = MagicMock()
        query_str = str(query).lower()
        
        if "workspace_members" in query_str:
            # Return matching mock membership from state
            m = state["memberships"][0] if state["memberships"] else None
            mock_result.scalars.return_value.first.return_value = m
        elif "workspace_audit_logs" in query_str:
            mock_result.scalars.return_value.all.return_value = state["logs"]
            
        return mock_result

    db.execute = mock_execute
    
    def mock_add(instance):
        from datetime import datetime
        if isinstance(instance, models.WorkspaceAuditLog):
            instance.id = uuid.uuid4()
            instance.created_at = datetime.utcnow()
            state["logs"].append(instance)
            
    db.add = mock_add
    
    # Expose state to the tests
    db.test_state = state
    return db


# ─────────────────────────────────────────────────────────────────
# Unit & Integration Tests
# ─────────────────────────────────────────────────────────────────

def test_model_instantiation():
    """Verify ORM model instantiates with correct fields."""
    ws_id = uuid.uuid4()
    u_id = uuid.uuid4()
    log = models.WorkspaceAuditLog(
        workspace_id=ws_id,
        user_id=u_id,
        action="PROJECT_EXPORT",
        details="Exported Project ABC to format MP4"
    )
    assert log.workspace_id == ws_id
    assert log.user_id == u_id
    assert log.action == "PROJECT_EXPORT"
    assert log.details == "Exported Project ABC to format MP4"


@pytest.mark.anyio
async def test_repository_methods(mock_db):
    """Verify WorkspaceAuditLogRepository handles CRUD operations."""
    ws_id = uuid.uuid4()
    u_id = uuid.uuid4()
    
    # Create log
    log = await WorkspaceAuditLogRepository.create_log(
        db=mock_db,
        workspace_id=ws_id,
        user_id=u_id,
        action="USER_INVITED",
        details="Invited guest@gmail.com"
    )
    assert log.action == "USER_INVITED"
    assert log.details == "Invited guest@gmail.com"
    assert len(mock_db.test_state["logs"]) == 1
    
    # Fetch logs
    logs = await WorkspaceAuditLogRepository.get_logs_by_workspace(mock_db, ws_id)
    assert len(logs) == 1
    assert logs[0].action == "USER_INVITED"


@pytest.mark.anyio
async def test_service_log_action_unauthorized(mock_db):
    """Log action fails if user is not a member of the workspace."""
    ws_id = str(uuid.uuid4())
    u_id = uuid.uuid4()
    
    # State has no memberships -> Not a member
    mock_db.test_state["memberships"] = []
    
    with pytest.raises(Exception) as exc_info:
        await WorkspaceAuditLogService.log_action(
            db=mock_db,
            workspace_id=ws_id,
            user_id=u_id,
            action="SCENE_EDIT"
        )
    assert "not a member" in str(exc_info.value.detail).lower()


@pytest.mark.anyio
async def test_service_list_logs_authorized_vs_unauthorized(mock_db):
    """List logs permits Owners/Admins but rejects Translator/Guest."""
    ws_id = str(uuid.uuid4())
    current_user = models.User(id=uuid.uuid4())
    
    # Scenario A: User is Admin (Allowed)
    mock_db.test_state["memberships"] = [
        models.WorkspaceMember(workspace_id=uuid.UUID(ws_id), user_id=current_user.id, role="Admin")
    ]
    logs = await WorkspaceAuditLogService.list_logs(mock_db, ws_id, current_user)
    assert isinstance(logs, list)
    
    # Scenario B: User is Translator (Denied)
    mock_db.test_state["memberships"] = [
        models.WorkspaceMember(workspace_id=uuid.UUID(ws_id), user_id=current_user.id, role="Translator")
    ]
    with pytest.raises(Exception) as exc_info:
        await WorkspaceAuditLogService.list_logs(mock_db, ws_id, current_user)
    assert "only owner or admin" in str(exc_info.value.detail).lower()


def test_api_endpoints_integration(mock_db):
    """Assert REST API endpoints perform authorization and validation."""
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    ws_id = "22222222-2222-2222-2222-222222222222"
    user_id = "11111111-1111-1111-1111-111111111111"
    
    try:
        # Scenario A: Create log entry
        # Mock membership for creation (user is just a member)
        mock_db.test_state["memberships"] = [
            models.WorkspaceMember(workspace_id=uuid.UUID(ws_id), user_id=uuid.UUID(user_id), role="Editor")
        ]
        
        payload = {"action": "PROJECT_DELETE", "details": "Deleted project X"}
        res_post = client.post(f"/api/v1/workspaces/{ws_id}/audit-logs", json=payload)
        assert res_post.status_code == 201
        data = res_post.json()
        assert data["action"] == "PROJECT_DELETE"
        assert data["details"] == "Deleted project X"
        
        # Scenario B: List logs as Editor (Forbidden)
        res_list_forbidden = client.get(f"/api/v1/workspaces/{ws_id}/audit-logs")
        assert res_list_forbidden.status_code == 403
        
        # Scenario C: List logs as Owner (Success)
        mock_db.test_state["memberships"] = [
            models.WorkspaceMember(workspace_id=uuid.UUID(ws_id), user_id=uuid.UUID(user_id), role="Owner")
        ]
        res_list_success = client.get(f"/api/v1/workspaces/{ws_id}/audit-logs")
        assert res_list_success.status_code == 200
        assert len(res_list_success.json()) == 1
        assert res_list_success.json()[0]["action"] == "PROJECT_DELETE"
    finally:
        app.dependency_overrides.clear()
