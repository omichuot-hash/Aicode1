import pytest
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.routes import training_center

def _user_override():
    return models.User(id="user_test", email="train_test@filmai.com", role="Editor")

def setup_function():
    # Reset registry to default mock states
    training_center.datasets_registry = {
        "dataset_images_leo": {
            "id": "dataset_images_leo",
            "name": "Leo Character Close-ups",
            "type": "images",
            "samples_count": 25,
            "size_bytes": 48200000,
            "status": "ready"
        }
    }
    training_center.training_jobs = {
        "job_lora_leo": {
            "id": "job_lora_leo",
            "name": "Leo LoRA Model (v1)",
            "type": "lora_character",
            "dataset_id": "dataset_images_leo",
            "status": "completed",
            "progress": 100.0,
            "epochs": 10,
            "learning_rate": 0.0001,
            "checkpoints": ["epoch_5.safetensors", "epoch_10.safetensors"],
            "metrics": {"loss": 0.045, "accuracy": 98.2},
            "history": [{"version": 1, "timestamp": "2026-07-05T12:00:00Z", "changed_by": "director@filmai.com"}]
        }
    }

def test_list_datasets():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/training-center/datasets")
        assert res.status_code == 200
        data = res.json()
        assert len(data["datasets"]) == 1
        assert data["datasets"][0]["id"] == "dataset_images_leo"
    finally:
        app.dependency_overrides.clear()

def test_register_dataset():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/training-center/datasets", json={
            "name": "Film Noir Cinematic Frames",
            "type": "images",
            "samples_count": 40,
            "size_bytes": 85000000
        })
        assert res.status_code == 200
        assert res.json()["status"] == "success"
        
        # Verify dataset registered
        res_list = client.get("/api/v1/training-center/datasets")
        assert len(res_list.json()["datasets"]) == 2
    finally:
        app.dependency_overrides.clear()

def test_list_and_launch_jobs():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # List
        res_list = client.get("/api/v1/training-center/jobs")
        assert res_list.status_code == 200
        assert len(res_list.json()["jobs"]) == 1

        # Launch new job
        res_launch = client.post("/api/v1/training-center/jobs", json={
            "name": "Leo LoRA Model (v2)",
            "type": "lora_character",
            "dataset_id": "dataset_images_leo",
            "epochs": 20,
            "learning_rate": 0.00005
        })
        assert res_launch.status_code == 200
        assert res_launch.json()["status"] == "launched"

        # Launch invalid dataset ID returns 400
        res_invalid = client.post("/api/v1/training-center/jobs", json={
            "name": "Invalid Dataset Run",
            "type": "lora_character",
            "dataset_id": "invalid_dataset_id",
            "epochs": 10,
            "learning_rate": 0.0001
        })
        assert res_invalid.status_code == 400
    finally:
        app.dependency_overrides.clear()

def test_optimize_prompt():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/training-center/prompts/optimize", json={
            "raw_prompt": "a sunset scenario in the mountains",
            "target_style": "Ethereal Sunset Landscape"
        })
        assert res.status_code == 200
        assert "Ethereal Sunset Landscape" in res.json()["optimized_prompt"]
        assert "volumetric cinematic lighting" in res.json()["optimized_prompt"]
    finally:
        app.dependency_overrides.clear()

def test_get_evaluations():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/training-center/evaluations")
        assert res.status_code == 200
        assert len(res.json()["evaluations"]) == 2
        assert res.json()["evaluations"][0]["lora_id"] == "job_lora_leo"
    finally:
        app.dependency_overrides.clear()
