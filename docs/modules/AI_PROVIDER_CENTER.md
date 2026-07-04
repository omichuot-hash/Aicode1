# Module Specification: AI Provider Center (AI_PROVIDER_CENTER)

## 1. Purpose
Manages third-party AI integration keys, monitors endpoint health, controls failover routes, and tracks billing consumption.

## 2. Features
* Encrypted credential storage (using AES-256-GCM).
* Real-time API latency tracking and dashboard.
* Dynamic provider switching (redirects tasks if primary APIs throw errors).
* Custom routing rule configurator.

## 3. User Flow
1. Workspace Admin enters the AI settings dashboard.
2. Admin enters developer tokens (e.g. Gemini Developer API, ElevenLabs keys).
3. System encrypts tokens, runs preflight validation checks, and updates integration statuses.
4. Admin configures failover preferences (e.g., "Use Gemini-1.5-flash if Pro latency exceeds 3000ms").

## 4. UI Components
* **Integrations Panel:** Secure forms mapping credentials input fields.
* **Provider Status Board:** Grid displaying latencies and active status tags.
* **Rules Console:** Flow-builder drag-and-drop dashboard setting up routing paths.

## 5. Database Tables
* `ai_providers`: Stores encrypted API tokens, base URLs, and active toggle statuses.
* `ai_usage_history`: Records token sizes, API response latencies, and billing costs.

## 6. API Endpoints
* **GET** `/api/v1/ai-providers` (list active configurations).
* **POST** `/api/v1/ai-providers` (register or update credential keys).
* **GET** `/api/v1/ai-providers/health` (returns latencies and status metrics).

## 7. AI Workflow
* None (Serves as the connection gateway managing integrations).

## 8. Background Jobs
* **API Heartbeat Scheduler:** Runs every 5 minutes testing provider endpoints and updating the status board database.

## 9. Future Scalability
* Smart model routing: automatically routing text, image, and voice requests to the cheapest model that meets the user's quality requirements.
