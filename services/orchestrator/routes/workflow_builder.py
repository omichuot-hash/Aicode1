from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, ConfigDict
from services.orchestrator import models
from services.orchestrator.routes.auth import get_current_user
import uuid

router = APIRouter(prefix="/workflow/builder", tags=["Visual AI Workflow Builder"])

# In-memory database of created visual workflows
workflows_registry: Dict[str, Dict[str, Any]] = {
    "flow_draft_render": {
        "id": "flow_draft_render",
        "name": "Screenplay Draft & Render",
        "version": 1,
        "nodes": [
            {"id": "node_script", "type": "script", "x": 100, "y": 150, "data": {"retries": 3}},
            {"id": "node_storyboard", "type": "storyboard", "x": 350, "y": 150, "data": {"retries": 2}},
            {"id": "node_render", "type": "render", "x": 600, "y": 150, "data": {"retries": 1}}
        ],
        "connections": [
            {"from": "node_script", "to": "node_storyboard"},
            {"from": "node_storyboard", "to": "node_render"}
        ],
        "variables": {"script_length": "short", "aspect_ratio": "16:9"},
        "history": [
            {"version": 1, "timestamp": "2026-07-05T12:00:00Z", "changed_by": "director@filmai.com"}
        ]
    }
}

# ─── Schemas ───

class WorkflowNode(BaseModel):
    id: str
    type: str
    x: float
    y: float
    data: Optional[Dict[str, Any]] = None

class WorkflowConnection(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    from_node: str = Field(..., alias="from")
    to_node: str = Field(..., alias="to")

class WorkflowSavePayload(BaseModel):
    id: Optional[str] = None
    name: str = Field(..., min_length=1)
    nodes: List[WorkflowNode]
    connections: List[WorkflowConnection]
    variables: Optional[Dict[str, Any]] = None

class RunWorkflowPayload(BaseModel):
    variables_override: Optional[Dict[str, Any]] = None

# ─── Endpoints ───

@router.get("")
async def list_workflows(current_user: models.User = Depends(get_current_user)):
    """
    List all saved visual workflows.
    """
    return {"workflows": list(workflows_registry.values()), "count": len(workflows_registry)}

@router.post("")
async def save_workflow(payload: WorkflowSavePayload, current_user: models.User = Depends(get_current_user)):
    """
    Create or update a visual workflow graph configuration.
    """
    flow_id = payload.id or f"flow_{uuid.uuid4().hex[:12]}"
    is_new = flow_id not in workflows_registry

    # Determine next version
    version = 1
    history = []
    if not is_new:
        version = workflows_registry[flow_id]["version"] + 1
        history = workflows_registry[flow_id]["history"]

    # Append to version history
    history.append({
        "version": version,
        "timestamp": "2026-07-05T14:10:00Z",
        "changed_by": current_user.email
    })

    # Convert connection models
    connections_list = []
    for conn in payload.connections:
        connections_list.append({"from": conn.from_node, "to": conn.to_node})

    workflow_data = {
        "id": flow_id,
        "name": payload.name,
        "version": version,
        "nodes": [n.model_dump() for n in payload.nodes],
        "connections": connections_list,
        "variables": payload.variables or {},
        "history": history
    }

    workflows_registry[flow_id] = workflow_data
    return {"status": "success", "workflow_id": flow_id, "version": version}

@router.delete("/{flow_id}")
async def delete_workflow(flow_id: str, current_user: models.User = Depends(get_current_user)):
    """
    Delete a visual workflow.
    """
    if flow_id not in workflows_registry:
        raise HTTPException(status_code=404, detail="Workflow not found.")
    del workflows_registry[flow_id]
    return {"status": "deleted", "workflow_id": flow_id}

@router.post("/{flow_id}/run")
async def run_visual_workflow(flow_id: str, payload: Optional[RunWorkflowPayload] = None, current_user: models.User = Depends(get_current_user)):
    """
    Execute the visual workflow, returning starting node states.
    """
    flow = workflows_registry.get(flow_id)
    if not flow:
        raise HTTPException(status_code=404, detail="Workflow not found.")

    # Mark node execution progress triggers
    node_progress = {}
    for node in flow["nodes"]:
        node_progress[node["id"]] = "queued"

    return {
        "status": "running",
        "workflow_id": flow_id,
        "node_progress": node_progress,
        "variables": {**flow["variables"], **(payload.variables_override or {})}
    }

@router.get("/{flow_id}/history")
async def get_workflow_history(flow_id: str, current_user: models.User = Depends(get_current_user)):
    """
    Get the version history list of the workflow.
    """
    flow = workflows_registry.get(flow_id)
    if not flow:
        raise HTTPException(status_code=404, detail="Workflow not found.")
    return {"history": flow["history"]}

@router.post("/import")
async def import_workflow(payload: WorkflowSavePayload, current_user: models.User = Depends(get_current_user)):
    """
    Import a visual workflow graph configuration from exported JSON files.
    """
    flow_id = f"flow_{uuid.uuid4().hex[:12]}"
    
    connections_list = []
    for conn in payload.connections:
        connections_list.append({"from": conn.from_node, "to": conn.to_node})

    workflow_data = {
        "id": flow_id,
        "name": f"{payload.name} (Imported)",
        "version": 1,
        "nodes": [n.model_dump() for n in payload.nodes],
        "connections": connections_list,
        "variables": payload.variables or {},
        "history": [
            {"version": 1, "timestamp": "2026-07-05T14:10:00Z", "changed_by": current_user.email}
        ]
    }
    workflows_registry[flow_id] = workflow_data
    return {"status": "imported", "workflow_id": flow_id, "workflow": workflow_data}
