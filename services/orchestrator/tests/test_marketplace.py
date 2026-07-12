import pytest
import uuid
import hashlib
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.infrastructure.plugin_sdk import PluginSandbox
from services.orchestrator.routes import marketplace_plugins

def _admin_override():
    return models.User(id="admin_test", email="admin@filmai.com", role="Admin")

def _user_override():
    return models.User(id="user_test", email="editor@filmai.com", role="Editor")

def setup_function():
    # Reset installed registry
    marketplace_plugins.installed_plugins = {"sys_core": "1.0.0"}

def test_marketplace_list():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/marketplace/plugins")
        assert res.status_code == 200
        data = res.json()
        assert "plugins" in data
        assert len(data["plugins"]) >= 3
        
        # Test search filter
        res = client.get("/api/v1/marketplace/plugins?search=WhisperX")
        assert res.status_code == 200
        assert len(res.json()["plugins"]) == 1

        # Test category filter
        res = client.get("/api/v1/marketplace/plugins?category=video")
        assert res.status_code == 200
        assert len(res.json()["plugins"]) == 1
    finally:
        app.dependency_overrides.clear()

def test_marketplace_install_uninstall_unauthorized():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Installing requires Admin/Owner roles
        res = client.post("/api/v1/marketplace/plugins/install", json={"plugin_id": "pl_sub_whisper"})
        assert res.status_code == 403
    finally:
        app.dependency_overrides.clear()

def test_marketplace_install_uninstall_success():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _admin_override
    try:
        # Install successfully
        res = client.post("/api/v1/marketplace/plugins/install", json={"plugin_id": "pl_sub_whisper"})
        assert res.status_code == 200
        assert res.json()["status"] == "success"

        # Update version successfully
        res = client.post("/api/v1/marketplace/plugins/update", json={"plugin_id": "pl_sub_whisper", "target_version": "1.3.0"})
        assert res.status_code == 200
        assert res.json()["version"] == "1.3.0"

        # Uninstall successfully
        res = client.post("/api/v1/marketplace/plugins/uninstall", json={"plugin_id": "pl_sub_whisper"})
        assert res.status_code == 200
        assert res.json()["status"] == "uninstalled"
    finally:
        app.dependency_overrides.clear()

def test_marketplace_reviews():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/marketplace/plugins/pl_sub_whisper/review", json={
            "rating": 5,
            "comment": "Works flawlessly!"
        })
        assert res.status_code == 200
        assert res.json()["status"] == "success"
        
        # Verify the rating updated in registry
        res = client.get("/api/v1/marketplace/plugins?search=WhisperX")
        assert res.json()["plugins"][0]["rating"] == 4.5  # Average of 4 (original) and 5
    finally:
        app.dependency_overrides.clear()

def test_sandbox_execution_and_keywords():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Test success sandbox hook execution
        code = """
@plugin_hook("pre_render")
def render_handler(payload):
    payload["width"] = 1920
    return payload
"""
        res = client.post("/api/v1/marketplace/plugins/sandbox/test", json={
            "code_content": code,
            "hook_name": "pre_render",
            "payload_data": {"width": 1280}
        })
        assert res.status_code == 200
        assert res.json()["result"]["width"] == 1920

        # Test static forbidden code check validation
        bad_code = """
import os
os.system("echo hacked")
"""
        res = client.post("/api/v1/marketplace/plugins/sandbox/test", json={
            "code_content": bad_code,
            "hook_name": "pre_render",
            "payload_data": {}
        })
        assert res.status_code == 422
        assert "Forbidden: Use of forbidden keyword" in res.json()["message"] or "Security Sandbox Violation" in res.json()["message"]
    finally:
        app.dependency_overrides.clear()

def test_package_signature_checks():
    clean_code = "print('Hello verified world!')"
    separator = "\n\n"
    signature_hash = hashlib.sha256((clean_code + separator).encode("utf-8")).hexdigest()
    signed_code = clean_code + separator + f"# SIGNATURE: {signature_hash}"

    # Verify signature passes
    assert PluginSandbox.verify_package_signature(signed_code) is True

    # Modified signed code fails
    modified_code = clean_code + " " + separator + f"# SIGNATURE: {signature_hash}"
    assert PluginSandbox.verify_package_signature(modified_code) is False

