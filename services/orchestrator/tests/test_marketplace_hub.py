import pytest
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.routes import marketplace as hub_module

# ─── Auth override ───
def _user_override():
    return models.User(
        id="user_test_hub",
        email="hubtester@filmai.com",
        role="Admin"
    )

def setup_function():
    """Reset mutable in-memory state between tests."""
    hub_module.installed_items.clear()
    hub_module.publisher_items.clear()
    
    # Restore catalog modifications
    for k, v in hub_module.catalog.items():
        v["reviews"] = []
        v["rating"] = 4.8  # Reset some ratings
        if k == "hub_pl_lora_trainer":
            v["installs"] = 2910

def test_get_categories():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/marketplace/hub/categories")
        assert res.status_code == 200
        data = res.json()
        assert "categories" in data
        assert "total_items" in data
        assert data["total_items"] > 0
        assert any(c["id"] == "plugin" for c in data["categories"])
    finally:
        app.dependency_overrides.clear()

def test_browse_catalog_and_search():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Get all
        res = client.get("/api/v1/marketplace/hub/catalog")
        assert res.status_code == 200
        data = res.json()
        assert len(data["items"]) > 0
        
        # Search
        res = client.get("/api/v1/marketplace/hub/catalog?search=Flux")
        assert res.status_code == 200
        data = res.json()
        assert any("Flux" in item["name"] for item in data["items"])
        
        # Sort
        res = client.get("/api/v1/marketplace/hub/catalog?sort=name")
        assert res.status_code == 200
        data = res.json()
        assert len(data["items"]) > 0
    finally:
        app.dependency_overrides.clear()

def test_get_featured():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/marketplace/hub/featured")
        assert res.status_code == 200
        data = res.json()
        assert "featured" in data
        assert "trending" in data
        assert "new_arrivals" in data
        assert "top_rated" in data
    finally:
        app.dependency_overrides.clear()

def test_get_single_item_detail():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/marketplace/hub/catalog/hub_pl_lora_trainer")
        assert res.status_code == 200
        data = res.json()
        assert data["id"] == "hub_pl_lora_trainer"
        assert "version_history" in data
        assert data["installed"] is False
    finally:
        app.dependency_overrides.clear()

def test_install_uninstall_update_check():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Install
        res = client.post("/api/v1/marketplace/hub/install", json={"item_id": "hub_pl_lora_trainer", "resolve_dependencies": True})
        assert res.status_code == 201
        data = res.json()
        assert data["status"] == "installed"
        assert data["item_id"] == "hub_pl_lora_trainer"
        
        # Check installed list
        res = client.get("/api/v1/marketplace/hub/installed")
        assert res.status_code == 200
        installed = res.json()["installed"]
        assert any(item["id"] == "hub_pl_lora_trainer" for item in installed)
        
        # Check updates (should be up-to-date initially)
        res = client.get("/api/v1/marketplace/hub/check-updates")
        assert res.status_code == 200
        assert res.json()["count"] == 0
        
        # Simulate outdated version
        hub_module.installed_items["hub_pl_lora_trainer"]["version"] = "1.0.0"
        res = client.get("/api/v1/marketplace/hub/check-updates")
        assert res.json()["count"] == 1
        assert res.json()["updates_available"][0]["item_id"] == "hub_pl_lora_trainer"
        
        # Update
        res = client.post("/api/v1/marketplace/hub/update", json={"item_id": "hub_pl_lora_trainer"})
        assert res.status_code == 200
        assert res.json()["status"] == "updated"
        assert res.json()["new_version"] == "2.1.0"
        
        # Uninstall
        res = client.post("/api/v1/marketplace/hub/uninstall", json={"item_id": "hub_pl_lora_trainer"})
        assert res.status_code == 200
        assert res.json()["status"] == "uninstalled"

        # Also uninstall the resolved dependency comfyui
        res = client.post("/api/v1/marketplace/hub/uninstall", json={"item_id": "hub_pl_comfyui"})
        assert res.status_code == 200
        assert res.json()["status"] == "uninstalled"
        
        # Verify uninstalled
        res = client.get("/api/v1/marketplace/hub/installed")
        assert res.json()["count"] == 0
    finally:
        app.dependency_overrides.clear()

def test_resolve_dependencies():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/marketplace/hub/dependencies/resolve", json={"item_id": "hub_pl_lora_trainer"})
        assert res.status_code == 200
        data = res.json()
        assert data["item_id"] == "hub_pl_lora_trainer"
        assert "dependency_tree" in data
        assert any(dep["id"] == "hub_pl_comfyui" for dep in data["dependency_tree"])
    finally:
        app.dependency_overrides.clear()

def test_submit_and_get_reviews():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Submit review
        res = client.post("/api/v1/marketplace/hub/hub_pl_lora_trainer/review", json={
            "rating": 5,
            "comment": "Amazing time saver for training character models!"
        })
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "submitted"
        
        # Get reviews
        res = client.get("/api/v1/marketplace/hub/hub_pl_lora_trainer/reviews")
        assert res.status_code == 200
        data = res.json()
        assert data["review_count"] == 1
        assert data["reviews"][0]["comment"] == "Amazing time saver for training character models!"
    finally:
        app.dependency_overrides.clear()

def test_publisher_actions():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Publish new item
        res = client.post("/api/v1/marketplace/hub/publish", json={
            "name": "Custom SciFi Font Pack",
            "category": "subtitle_style",
            "description": "Premium typography presets for high-end futuristic science fiction films.",
            "version": "1.0.0",
            "tags": ["fonts", "scifi", "typography"],
            "dependencies": [],
            "license": "MIT",
            "compatibility": ">=1.0.0"
        })
        assert res.status_code == 201
        data = res.json()
        assert data["status"] == "published"
        item_id = data["item_id"]
        
        # List publisher items
        res = client.get("/api/v1/marketplace/hub/publisher/my-items")
        assert res.status_code == 200
        assert res.json()["count"] == 1
        assert res.json()["items"][0]["id"] == item_id
        
        # Get stats
        res = client.get("/api/v1/marketplace/hub/publisher/stats")
        assert res.status_code == 200
        stats = res.json()
        assert stats["published_items"] == 1
        assert stats["total_installs"] == 0
    finally:
        app.dependency_overrides.clear()

def test_marketplace_analytics():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Overview
        res = client.get("/api/v1/marketplace/hub/analytics/overview")
        assert res.status_code == 200
        data = res.json()
        assert "summary" in data
        assert "top_downloaded" in data
        assert "top_rated" in data
        assert "category_breakdown" in data
        
        # Trends
        res = client.get("/api/v1/marketplace/hub/analytics/trends")
        assert res.status_code == 200
        data = res.json()
        assert "period" in data
        assert "data" in data
    finally:
        app.dependency_overrides.clear()
