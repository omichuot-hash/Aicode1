import pytest
import asyncio
import uuid
from unittest.mock import AsyncMock, MagicMock
from services.orchestrator.infrastructure.provider_center import AIProviderCenter, AIProviderException
from services.orchestrator.infrastructure.agent_runtime import DirectorAgent, ScreenwriterAgent
from services.orchestrator.infrastructure.workflow_engine import WorkflowEngine
from services.orchestrator.infrastructure.asset_manager import AssetManager
from services.orchestrator import models

@pytest.mark.asyncio
async def test_provider_center_failover_and_cost_tracking():
    mock_db = AsyncMock()
    mock_db.commit = AsyncMock()
    mock_db.add = MagicMock()
    
    center = AIProviderCenter()
    
    # 1. Test rate limit checks
    assert center.check_rate_limit("openai", limit=2) is True
    assert center.check_rate_limit("openai", limit=2) is True
    assert center.check_rate_limit("openai", limit=2) is False

    # 2. Test failover: call "openai" with "fail" prompt triggers fallback to "gemini"
    payload = {"prompt": "trigger fail option"}
    res = await center.call_provider(
        provider="openai",
        task_type="text",
        payload=payload,
        workspace_id=str(uuid.uuid4()),
        db=mock_db,
        failover_list=["gemini"]
    )
    assert res["status"] == "success"
    assert res["provider"] == "gemini" # failed openai fallback to gemini!
    assert mock_db.add.called is True

@pytest.mark.asyncio
async def test_agent_runtime_execution():
    mock_db = AsyncMock()
    mock_db.commit = AsyncMock()
    mock_db.add = MagicMock()
    
    director = DirectorAgent()
    res = await director.execute_task(
        prompt="Setup the camera angle",
        workspace_id=str(uuid.uuid4()),
        db=mock_db
    )
    assert res["success"] is True
    assert res["agent_role"] == "director"
    assert "Compiled output" in res["data"]

@pytest.mark.asyncio
async def test_workflow_engine_dag_execution():
    mock_db = AsyncMock()
    mock_db.commit = AsyncMock()
    
    engine = WorkflowEngine()
    progress_updates = []
    
    # Subscribe to status events
    def on_progress(wf_id, step, pct):
        progress_updates.append((step, pct))
        
    engine.subscribe(on_progress)
    
    # Define task dependency graph: step B depends on step A
    dag_steps = {
        "parse_script": [],
        "synthesize_voice": ["parse_script"]
    }
    
    status = await engine.execute_dag(
        workflow_id=str(uuid.uuid4()),
        dag_steps=dag_steps,
        db=mock_db
    )
    assert status == "completed"
    assert len(progress_updates) == 2
    assert progress_updates[0] == ("parse_script", 50.0)
    assert progress_updates[1] == ("synthesize_voice", 100.0)

@pytest.mark.asyncio
async def test_asset_manager_search_and_tagging():
    mock_db = AsyncMock()
    proj_uuid = uuid.uuid4()
    
    mock_assets = [
        models.MediaAsset(
            project_id=proj_uuid,
            file_url="url1",
            file_type="image",
            filename="helmet_frame",
            metadata_json={"tags": ["sci-fi", "helmet", "storyboard"]}
        ),
        models.MediaAsset(
            project_id=proj_uuid,
            file_url="url2",
            file_type="audio",
            filename="zephyr_speech",
            metadata_json={"tags": ["vocal", "dialogue"]}
        )
    ]
    
    # Setup mock query execution
    mock_result = MagicMock()
    mock_result.scalars.return_value.all.return_value = mock_assets
    mock_db.execute.return_value = mock_result
    
    manager = AssetManager()
    
    # Search for tag "sci-fi"
    matches_sci = await manager.search_assets(proj_uuid, "sci-fi", mock_db)
    assert len(matches_sci) == 1
    assert matches_sci[0].filename == "helmet_frame"
    
    # Search for tag "dialogue"
    matches_dialogue = await manager.search_assets(proj_uuid, "dialogue", mock_db)
    assert len(matches_dialogue) == 1
    assert matches_dialogue[0].filename == "zephyr_speech"
