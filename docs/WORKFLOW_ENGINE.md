# Workflow Engine Architecture Specification

This document details the design of the Workflow Engine for FilmAI Studio, coordinating visual node configurations, conditional routing, asynchronous execution, and multi-agent pipelines.

---

## 1. Engine Topology & DAG Model

The Workflow Engine compiles drag-and-drop node maps into a Directed Acyclic Graph (DAG) schema. The Orchestrator gateway executes this graph by tracking active nodes and queueing tasks in background workers.

```
          +-------------------------------------------------+
          |          Drag and Drop Node Graph UI            |
          +-------------------------------------------------+
                                   |
                                   v (JSON DAG Compilation)
          +-------------------------------------------------+
          |            Workflow Graph Compiler              |
          +-------------------------------------------------+
                                   |
                                   v (Execution State Machine)
          +-------------------------------------------------+
          |          Redis Session Execution State          |
          +-------------------------------------------------+
             /                     |                     \
            v                      v                      v
    [ Action Node ]        [ Conditional Branch ]    [ Approval Gate ]
    - Celery task          - Evaluate expression     - Pause run, alert
    - Webhook trigger                                - Wait for user
```

---

## 2. Graph Node Schema & JSON Representation

Visual workflows are compiled into a structured JSON configuration detailing nodes, input parameters, execution constraints, and edge connections:

```json
{
  "workflow_id": "wf_script_to_video_01",
  "name": "Auto Scene Rendering Pipeline",
  "nodes": [
    {
      "id": "node_1",
      "type": "trigger",
      "action": "on_script_upload",
      "outputs": ["node_2"]
    },
    {
      "id": "node_2",
      "type": "ai_agent",
      "agent_preset": "script_analyst",
      "inputs": {
        "text": "{{ trigger.payload.text }}"
      },
      "outputs": ["node_3"]
    },
    {
      "id": "node_3",
      "type": "conditional_branch",
      "expression": "len(context.node_2.output.scenes) > 0",
      "branches": {
        "true": ["node_4"],
        "false": ["node_error"]
      }
    },
    {
      "id": "node_4",
      "type": "loop",
      "iterator": "context.node_2.output.scenes",
      "action": "node_5",
      "outputs": ["node_6"]
    },
    {
      "id": "node_5",
      "type": "ai_agent",
      "agent_preset": "storyboarder",
      "inputs": {
        "scene": "{{ loop.item }}"
      }
    },
    {
      "id": "node_6",
      "type": "human_approval",
      "assigned_roles": ["producer"],
      "message": "Verify generated storyboard layouts before video compilation.",
      "outputs": ["node_7"]
    },
    {
      "id": "node_7",
      "type": "action",
      "action": "compile_timeline",
      "retry": {
        "max_attempts": 3,
        "backoff_factor": 2
      },
      "outputs": ["node_8"]
    },
    {
      "id": "node_8",
      "type": "webhook",
      "url": "https://api.studio.com/v1/notify",
      "method": "POST"
    }
  ]
}
```

---

## 3. Core Engine Components & Capabilities

### 3.1 Drag and Drop Editor
* The editor uses a node-graph canvas to build workflows by dragging triggers, conditions, and actions into a visual map.
* Edge connections validate input and output data compatibility (e.g. blocks connecting an audio output node directly to a video input node without an alignment step).

### 3.2 Conditional Branching
* Branch nodes evaluate Python-like syntax expressions against current execution variables.
* Supports data validation checks (e.g. checking scene durations or character counts to determine routing).

### 3.3 Loops & Iteration
* Loop nodes map across collections of assets (e.g. executing voice synthesis tasks for each character in a scene list).
* Executes tasks in parallel, waiting for all iterations to complete before continuing down the graph.

### 3.4 Retry Engine
* Handles transient runtime failures (e.g., API errors, worker timeouts).
* Retries tasks using exponential backoffs with configurable limit boundaries.

### 3.5 Queue Routing
* Routes active workflow nodes to priority task queues in Redis, separating fast operations from long rendering jobs.

### 3.6 Background Workers
* Workers run execution pipelines asynchronously, writing state updates back to the database.

### 3.7 Webhook Gateways
* **Outbound Webhooks:** Fires POST requests containing JSON updates to external API targets when a workflow reaches specific nodes.
* **Inbound Webhooks:** Listens for external API notifications (e.g. from third-party render services) to trigger subsequent execution nodes.

### 3.8 Human Approval Gate
* Pauses workflow execution at specific points (e.g., storyboard validation, credit consumption confirmations).
* Saves the current execution state to Redis, sets status to `paused`, and alerts assigned workspace users.
* Execution resumes only after a user submits an approval request: `POST /workflows/runs/{id}/approve`.

### 3.9 AI Agent Integrations
* Mounts AI agent tasks into the workflow pipeline, configuring model options, prompts, and temperature settings.

### 3.10 Execution History Audit Logs
* Records execution history logs inside `workflow_runs` tables.
* Tracks execution paths, timestamps, input/output logs, and error logs for each node.
