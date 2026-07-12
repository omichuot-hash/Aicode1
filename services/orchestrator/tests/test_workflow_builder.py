import pytest
import uuid
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.routes import workflow_builder

def _user_override():
    return models.User(id="user_test", email="builder_test@filmai.com", role="Editor")

def setup_function():
    # Reset registry to default mock state
    workflow_builder.workflows_registry = {
        "flow_draft_render": {
            "id": "flow_draft_render",
            "name": "Screenplay Draft & Render",
            "version": 1,
            "nodes": [
                {"id": "node_script", "type": "script", "x": 100, "y": 150, "data": {"retries": 3}},
                {"id": "node_render", "type": "render", "x": 600, "y": 150, "data": {"retries": 1}}
            ],
            "connections": [
                {"from": "node_script", "to": "node_render"}
            ],
            "variables": {"script_length": "short"},
            "history": [
                {"version": 1, "timestamp": "2026-07-05T12:00:00Z", "changed_by": "director@filmai.com"}
            ]
        }
    }

def test_list_workflows():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/workflow/builder")
        assert res.status_code == 200
        data = res.json()
        assert "workflows" in data
        assert len(data["workflows"]) == 1
        assert data["workflows"][0]["name"] == "Screenplay Draft & Render"
    finally:
        app.dependency_overrides.clear()

def test_save_new_and_update_workflow():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Create new
        res = client.post("/api/v1/workflow/builder", json={
            "name": "Voice Synthesis Dub",
            "nodes": [
                {"id": "node_script", "type": "script", "x": 100, "y": 100, "data": {"retries": 3}},
                {"id": "node_voice", "type": "voice", "x": 300, "y": 100, "data": {"retries": 2}}
            ],
            "connections": [
                {"from": "node_script", "to": "node_voice"}
            ],
            "variables": {"accent": "british"}
        })
        assert res.status_code == 200
        wf_id = res.json()["workflow_id"]
        assert res.json()["version"] == 1

        # Update existing
        res_update = client.post("/api/v1/workflow/builder", json={
            "id": wf_id,
            "name": "Voice Synthesis Dub (Updated)",
            "nodes": [
                {"id": "node_script", "type": "script", "x": 100, "y": 100, "data": {"retries": 3}},
                {"id": "node_voice", "type": "voice", "x": 300, "y": 100, "data": {"retries": 5}}  # modified data
            ],
            "connections": [
                {"from": "node_script", "to": "node_voice"}
            ],
            "variables": {"accent": "british", "new_val": "1"}
        })
        assert res_update.status_code == 200
        assert res_update.json()["version"] == 2

        # Verify history lists 2 versions
        res_history = client.get(f"/api/v1/workflow/builder/{wf_id}/history")
        assert res_history.status_code == 200
        assert len(res_history.json()["history"]) == 2
    finally:
        app.dependency_overrides.clear()

def test_run_workflow():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/workflow/builder/flow_draft_render/run", json={
            "variables_override": {"script_length": "long"}
        })
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "running"
        assert data["variables"]["script_length"] == "long"
        assert "node_script" in data["node_progress"]
    finally:
        app.dependency_overrides.clear()

def test_delete_workflow():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.delete("/api/v1/workflow/builder/flow_draft_render")
        assert res.status_code == 200
        assert res.json()["status"] == "deleted"
        
        # Verify not found
        res_get = client.get("/api/v1/workflow/builder")
        assert len(res_get.json()["workflows"]) == 0
    finally:
        app.dependency_overrides.clear()

def test_import_workflow():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/workflow/builder/import", json={
            "name": "External Flow Template",
            "nodes": [
                {"id": "node_translation", "type": "translation", "x": 100, "y": 100, "data": {}}
            ],
            "connections": []
        })
        assert res.status_code == 200
        assert res.json()["status"] == "imported"
        assert "External Flow Template (Imported)" in res.json()["workflow"]["name"]
    finally:
        app.dependency_overrides.clear()
