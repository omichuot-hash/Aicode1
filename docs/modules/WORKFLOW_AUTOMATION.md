# Module Specification: Workflow Automation (WORKFLOW_AUTOMATION)

## 1. Purpose
Provides a drag-and-drop workflow builder to design, trigger, and automate consecutive multi-agent creation steps.

## 2. Features
* Node-graph workflow canvas.
* Event-driven triggers (e.g. "On script update", "On dialogue generation success").
* Action nodes (e.g. "Trigger Voice Synthesis", "Generate Subtitles", "Send Slack Notification").
* Loop constructs and error-routing channels.

## 3. User Flow
1. User enters the Automation tab and clicks "New Flow".
2. User selects a trigger node (e.g. "New Script Uploaded").
3. User connects a "Screenplay Parser" action node to a "Voice Synthesis" action node.
4. User routes execution errors (e.g. "On synthesis failure") to a fallback route.
5. User activates the workflow to run on subsequent script events.

## 4. UI Components
* **Node Canvas Editor:** Interactive visual node grid editor.
* **Nodes Drawer Sidebar:** Catalog of triggers, actions, and conditional nodes.
* **Activity Monitor Drawer:** Status console displaying run statistics and history logs.

## 5. Database Tables
* `workflows`: Stores node JSON states, links, trigger settings, and toggle variables.
* `workflow_runs`: Logs run IDs, execution parameters, node metrics, and error logs.

## 6. API Endpoints
* **GET** `/api/v1/workflows` (list of workspace flows).
* **POST** `/api/v1/workflows` (save workflow configuration).
* **POST** `/api/v1/workflows/{id}/execute` (manually trigger a workflow run).

## 7. AI Workflow
* **Orchestration Planner:** Analyzes screenplay text structures, dynamically spawning parallel TTS and video rendering jobs.

## 8. Background Jobs
* **Workflow Executor:** Background worker resolving node logic, processing steps, and executing action modules.

## 9. Future Scalability
* Autogenous workflows where agents evaluate project targets and construct custom multi-node pipelines automatically.
