# Frozen Architecture: Master Implementation Rules

This document defines the strict development standards, directory ownership mappings, safety guidelines, and execution boundaries that all developers and AI agents must follow during the development of FilmAI Studio.

---

## 1. Core Architecture Rules
* **Strict Decoupling:** Decouple all heavy AI model execution (e.g., XTTS, Whisper, Wav2Lip) from the API Gateway and Celery worker daemons. Model execution must run inside independent, sidecar microservices called over gRPC or lightweight REST endpoints.
* **Stateless gateway servers:** The Orchestrator gateway must remain completely stateless. All session variables, active transaction counts, and scene locking records must be cached in Redis.

## 2. Folder Ownership
* `apps/web`: Frontend React layouts, styles, and virtualized canvas timelines.
* `packages/db`: Relational tables, schemas, migrations, and database connection pools exports. **Single source of truth for the database layout.**
* `packages/ui`: Shared React visual design components.
* `packages/agent-sdk`: LLM prompt compilation templates and tool bindings.
* `services/orchestrator`: Core APIs, authentication gateways, task managers, and billing ledgers.
* `services/voice-engine`: Voice cloning profiles, TTS tokenizers, and AudioSeal watermarking.
* `services/video-render`: Storyboard prompt generators, image diffusion models, and FFmpeg concatenators.

## 3. Dependency Rules
* **Exact Versions Pinning:** All Node.js packages in `package.json` and Python dependencies in `pyproject.toml` or `requirements.txt` must be pinned to exact versions. Do not use caret `^`, tilde `~`, or wildcard symbols.
* **Isolated Environments:** Python services must run in isolated `uv` virtual environments to prevent library conflicts.

## 4. Import Rules
* **Monorepo References:** Import shared packages using workspace tags (e.g. `import { db } from "@filmai/db"`).
* **No Cross-Package Relative Directory Traversals:** Importing resources from a separate package using directory traversals (e.g. `import { schema } from "../../../packages/db/src/schema"`) is strictly prohibited.

## 5. Module Boundaries
* **Isolated Database Context:** Only `services/orchestrator` holds direct connection strings to the PostgreSQL database. Voice and Video services must request database information through gRPC or REST sidecar routers.
* **Process Sandboxing:** Subprocesses (such as FFmpeg transcodes and script verification scripts) must run inside sandboxed container limits (using Docker or gVisor) to prevent host filesystem exploits.

## 6. Naming Conventions
* **Python Backend:**
  * Use `snake_case` for variables, helper functions, method names, and routes.
  * Use `PascalCase` for classes, SQLAlchemy models, and Pydantic schemas.
  * Use `UPPER_CASE` for configuration settings and global constants.
* **TypeScript Frontend:**
  * Use `camelCase` for variables, hook names, and state variables.
  * Use `PascalCase` for components, classes, and types/interfaces.
  * API payload JSON keys must match backend Pydantic models (use `snake_case` keys).

## 7. API Rules
* **REST Standards:** All routes must prefix `/api/v1`. Payloads must use JSON formats with explicit request schemas (Pydantic / Zod).
* **Return Code Scopes:**
  * `200 OK`: Successful synchronous read/write requests.
  * `201 Created`: Successful database record insertions.
  * `202 Accepted`: Asynchronous background task enqueued.
  * `400 Bad Request`: Input validation schema failures.
  * `401 Unauthorized`: Expired or invalid JWT token.
  * `402 Payment Required`: Insufficient credit balances to trigger generation.
  * `403 Forbidden`: Insufficient RBAC privileges.
  * `404 Not Found`: Resource coordinates do not exist.
  * `409 Conflict`: Target scene lock is currently held by another editor.
* **WebSockets Frame Format:** WebSocket messages must use structured frames: `{ "event": string, "data": dict }`.

## 8. Database Rules
* **Asynchronous Execution:** All PostgreSQL transactions must run inside async database sessions (`async with session.begin():`).
* **Safe Parameterized Inputs:** Direct raw SQL execution using string interpolation is prohibited. All custom queries must use parameterized inputs or ORM mappings to prevent SQL Injection.
* **Redis Lock Management:** Enforce database row locking policies using Redis key-value stores to prevent table-level lock contentions in PostgreSQL during parallel tasks.

## 9. Testing Rules
* **80% Coverage Target:** Pull requests must hit a minimum of **80% code coverage** before merge approval.
* **Framework Selections:** Run **Pytest** for backend validation, **Vitest** for frontend React components, and **Playwright** for end-to-end integration flows.

## 10. Security Rules
* **Biometric voice consent verification:** Cloned voice prints are generated only after users upload recordings of dynamic consent phrases.
* **Immediate Source Erasure:** Delete raw voice training audio uploads immediately after speaker embedding vectors are extracted.
* **Credentials Encryption:** Encrypt API keys and external developer tokens with AES-256-GCM algorithms prior to database insertion.
* **Audiosignature injection:** generated dialogue tracks must be stamped with **AudioSeal** watermarks.

## 11. Performance Rules
* **No Large Queue Payloads:** Task payloads in Redis queues must contain only S3 reference keys and configuration parameters. Direct binary media arrays are prohibited.
* **Proxy Transcoding:** Renders low-resolution visual proxy files in the background to speed up client-side timeline playback.
* **NVENC Acceleration:** FFmpeg transcode commands must utilize GPU NVENC hardware accelerators where available.

## 12. Logging Rules
* **Standard Logging Engine:** Use Python `logging` or Node `winston` engines.
* **Privacy Controls:** Logging raw credentials, plain passwords, user billing keys, or presigned URLs is strictly prohibited.
* **Log Level Configurations:** Use `INFO` for routing, `WARNING` for task retries, `ERROR` for database exceptions, and `CRITICAL` for payment failures.

## 13. Error Handling Rules
* **Standardized JSON Outputs:** API errors must return unified shapes: `{ "error_code": string, "message": string, "details": any }`.
* **Async Session Rollbacks:** Exception handlers must call `await session.rollback()` to close transaction locks before raising HTTP gateway errors.
* **Client-Side Interceptors:** Axios response interceptors must catch token refresh issues and display error notices before logging users out.

## 14. Background Worker Rules
* **Active VRAM Management:** Workers must check active VRAM limits before loading model weights, purging idle model weights to prevent memory faults.
* **Checkpoints Saving:** Long-running renders must periodically save progress checkpoints to allow workers to resume tasks if spot instances are terminated.

## 15. AI Coding Rules
* **JSON Schema Enforcement:** Prompts must enforce structured outputs using JSON schema parameters to prevent parser failures.
* **Self-Correcting Loops:** Code execution loops must capture parsing errors and feed them back to the LLM to trigger self-correcting edits (maximum 3 iterations).
