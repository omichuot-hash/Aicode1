import pytest
import os
import shutil
import json
import logging
import asyncio
from services.orchestrator.infrastructure.config_manager import infra_config
from services.orchestrator.infrastructure.logging_engine import JSONFormatter
from services.orchestrator.infrastructure.storage import LocalStorageProvider, UploadService
from services.orchestrator.infrastructure.queue_engine import QueueEngine, QueueTask
from services.orchestrator.infrastructure.error_handler import StudioException, register_studio_exception_handlers
from services.orchestrator.infrastructure.event_bus import global_event_bus, notification_service
from fastapi import FastAPI
from fastapi.testclient import TestClient
from services.orchestrator.main import app

def test_config_loader():
    # Verify environment values parsed cleanly
    assert infra_config.ACCESS_TOKEN_EXPIRE_MINUTES >= 1
    assert infra_config.DEFAULT_CREDITS >= 0.0

def test_json_logging_scrubber():
    formatter = JSONFormatter()
    # Log record with sensitive details
    record = logging.LogRecord("test_logger", logging.INFO, "path", 10, "Hello", None, None)
    record.extra_attrs = {
        "user_password": "supersecretpassword",
        "api_key": "ai-key-values",
        "safe_ref": "regular_identifier"
    }
    
    formatted = formatter.format(record)
    parsed = json.loads(formatted)
    
    assert parsed["user_password"] == "[REDACTED]"
    assert parsed["api_key"] == "[REDACTED]"
    assert parsed["safe_ref"] == "regular_identifier"

def test_local_storage_size_limit():
    provider = LocalStorageProvider(base_dir="test_storage")
    try:
        # Mock file data exceeding storage limit parameters
        mock_large_data = b"x" * (infra_config.STORAGE_MAX_SIZE_BYTES + 10)
        
        with pytest.raises(Exception) as exc_info:
            provider.save_file(mock_large_data, "large_file.txt")
            
        assert "exceeds configuration size" in str(exc_info.value)
    finally:
        if os.path.exists("test_storage"):
            shutil.rmtree("test_storage")

def test_upload_service_checksum():
    provider = LocalStorageProvider(base_dir="test_storage_checksum")
    upload_service = UploadService(provider)
    try:
        test_data = b"FilmAI Studio Cinematic render content verification"
        res = upload_service.handle_upload(test_data, "test.mp4")
        
        assert res["size_bytes"] == len(test_data)
        assert len(res["checksum"]) == 64  # SHA-256 hash length hex
        assert os.path.exists(os.path.join("test_storage_checksum", res["saved_path"]))
    finally:
        if os.path.exists("test_storage_checksum"):
            shutil.rmtree("test_storage_checksum")

@pytest.mark.asyncio
async def test_queue_retry_backoffs():
    engine = QueueEngine()
    execution_attempts = []
    
    # Task handler designed to fail 2 times then succeed
    def fail_twice_handler(task: QueueTask):
        execution_attempts.append(time_now_ms())
        if task.attempts < 2:
            raise RuntimeError("Task execution failed")
        task.payload["completed"] = True
        
    engine.register_handler("test_backoff", fail_twice_handler)
    
    # Use short backoff sleep mock (override asyncio.sleep during test run)
    original_sleep = asyncio.sleep
    async def mock_sleep(seconds):
        # Accelerate sleep times for unit tests
        await original_sleep(0.01)
    
    asyncio.sleep = mock_sleep
    try:
        task = await engine.enqueue("test_backoff", {"data": "test"})
        # Wait for background task using original sleep
        await original_sleep(0.1)
        
        assert task.status == "completed"
        assert task.attempts == 2
    finally:
        asyncio.sleep = original_sleep

@pytest.mark.asyncio
async def test_event_bus_notifications():
    notifications_delivered = []
    
    def on_custom_event(data):
        notifications_delivered.append(data)
        
    global_event_bus.subscribe("test_custom_notification", on_custom_event)
    global_event_bus.publish("test_custom_notification", {"test_id": "9982"})
    
    assert len(notifications_delivered) == 1
    assert notifications_delivered[0]["test_id"] == "9982"

def test_local_storage_path_traversal():
    provider = LocalStorageProvider(base_dir="test_storage_traversal")
    try:
        # Save a valid file first
        provider.save_file(b"safe content", "uploads/safe.txt")
        
        # Attempt to save or load using relative path traversal
        with pytest.raises(Exception) as exc_info:
            provider.save_file(b"malicious write", "uploads/../../../traversal_leak.txt")
        assert "Path traversal exploit attempt blocked" in str(exc_info.value)
        
        with pytest.raises(Exception) as exc_info:
            provider.get_file("uploads/../../../traversal_leak.txt")
        assert "Path traversal exploit attempt blocked" in str(exc_info.value)
    finally:
        if os.path.exists("test_storage_traversal"):
            shutil.rmtree("test_storage_traversal")

def test_health_metrics_endpoint():
    client = TestClient(app)
    # Ping health route
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    
    data = res.json()
    assert "status" in data
    assert "database" in data
    assert "queue_broker" in data
    assert "resources" in data

def test_rate_limiter_middleware():
    from fastapi import FastAPI
    from services.orchestrator.infrastructure.rate_limiter import RateLimitMiddleware
    
    dummy_app = FastAPI()
    dummy_app.add_middleware(RateLimitMiddleware, max_requests=2, window_seconds=60)
    
    @dummy_app.get("/test")
    def test_route():
        return {"ok": True}
        
    client = TestClient(dummy_app)
    
    # 1. First request
    res1 = client.get("/test")
    assert res1.status_code == 200
    
    # 2. Second request
    res2 = client.get("/test")
    assert res2.status_code == 200
    
    # 3. Third request should fail with 429
    res3 = client.get("/test")
    assert res3.status_code == 429
    assert res3.json()["error_code"] == "RATE_LIMIT_EXCEEDED"

def time_now_ms() -> int:
    import time
    return int(time.time() * 1000)
