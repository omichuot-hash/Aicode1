# FilmAI Studio Master Architecture & Specification

This document is the **Single Source of Truth** for the FilmAI Studio platform. It details the complete architecture, folder layout, data models, queue structures, media pipelines, permissions matrix, and deployment specifications.

---

## 1. Platform Vision & Topology

FilmAI Studio is an enterprise AI platform that automates the screenplay-to-video production pipeline. It enables creative teams to write scripts, cast synthesized voice actors, generate visual storyboards, align subtitles, and render final cinematic compositions within a unified workspace.

```mermaid
graph TD
    %% User Layer
    User[Editor / Producer Workspace] -->|WSS / HTTPS| WebApp[Next.js Web UI App]

    %% Gateway & Cache
    WebApp -->|Reverse Proxy| Gateway[API Gateway: FastAPI]
    Gateway -->|Read/Write| RDB[(PostgreSQL + pgvector)]
    Gateway -->|Lock & Session| Cache[(Redis Cache & Session Store)]

    %% Priority Queues
    Gateway -->|Enqueue Tasks| RedisQueue[(Redis Priority Queues)]
    
    %% Async Workers
    RedisQueue -->|Pull Realtime Task| WorkerR[Celery Worker: Realtime CPU/GPU]
    RedisQueue -->|Pull Batch Task| WorkerB[Celery Worker: Batch GPU Node]

    %% Specialized Services
    WorkerR -->|TTS & Cloning| VoiceEngine[Voice Service: XTTS / AudioSeal]
    WorkerR -->|Script Parsing| AgentSystem[Agent SDK: Gemini API]
    WorkerB -->|Video Diffusion| VideoEngine[Video Render Service]
    WorkerB -->|Stitching / Transcode| FFmpegEngine[FFmpeg Stitching Pipeline]

    %% Storage
    VoiceEngine -->|Save WAV/MP3| S3[(S3 Object Storage)]
    VideoEngine -->|Save MP4| S3
    FFmpegEngine -->|Save Master Video| S3
    S3 -->|Distribute| CDN[CloudFront CDN]
    CDN -->|Stream| WebApp
```

---

## 2. Directory Layout Scaffolding

The platform workspace is structured as a pnpm monorepo containing JavaScript/TypeScript web apps and Python backend services:

```
c:/Ai studio/
├── apps/
│   └── web/                 # Next.js 15 Web Dashboard App
├── packages/
│   ├── db/                  # Shared database schema models
│   ├── ui/                  # Shared design system components
│   └── agent-sdk/           # Agent prompts and tool helpers
├── services/
│   ├── orchestrator/        # FastAPI gateway, DB connection, queues
│   ├── voice-engine/        # Voice synthesis and clone engine
│   └── video-render/        # Image generation and FFmpeg composition
├── prompts/                 # Versioned prompt template files
├── storage/                 # Local media cache directory
├── docker-compose.yml       # Dev postgres, redis, and minio
├── package.json             # Root monorepo workspace configurations
├── pnpm-workspace.yaml      # Monorepo workspaces definition
└── turbo.json               # Turborepo cache configuration
```

---

## 3. Database Schema Specification

The database layer utilizes **PostgreSQL** with the `pgvector` extension enabled.

```mermaid
erDiagram
    WORKSPACES ||--o{ USERS : members
    WORKSPACES ||--o{ PROJECTS : contains
    PROJECTS ||--o{ CHARACTERS : defines
    PROJECTS ||--o{ SCENES : contains
    SCENES ||--|| SCRIPTS : contains
    SCENES ||--o{ STORYBOARDS : has
    SCENES ||--o{ AUDIO_TRACKS : includes
    SCENES ||--o{ VIDEO_CLIPS : includes
    VIDEO_CLIPS ||--o{ SUBTITLES : binds
```

### 3.1 Primary Tables & Index Configurations
* **`users`:** Unique email indexes, password authentication hashes, and system role parameters.
* **`workspaces`:** Tenant organization credentials, Stripe subscription keys, and credit ledger balances.
* **`projects`:** Configuration details (aspect ratios, framerates, target render codecs).
* **`characters`:** Speaker signatures, custom voice embeddings, and biometric consent verification hashes.
* **`scenes`:** Chronological scene sequences.
* **`scripts`:** Screenplay raw text and parsed dialogues with HNSW index configurations on `embedding` columns for cosine similarity searches:
  ```sql
  CREATE INDEX ON scripts USING hnsw (embedding vector_cosine_ops);
  ```
* **`audio_tracks`:** Caches synthesized dialogue tracks, file URLs, and duration statistics.
* **`video_clips`:** generated video assets, seed settings, and status flags.
* **`subtitles`:** Word-level timed JSON timestamps, WebVTT transcripts, and language tags.

---

## 4. API Gateway Endpoints

### 4.1 REST API Routes
* **Authentication:**
  * `POST /api/v1/auth/login` (returns JWT).
  * `POST /api/v1/auth/refresh` (renews access token).
* **Projects & Screens:**
  * `GET/POST /api/v1/projects` (workspace projects fetch).
  * `PUT /api/v1/projects/{id}/settings` (change canvas dimensions).
* **Script Parsing:**
  * `POST /api/v1/projects/{id}/script` (parses script dialogues).
* **Audio Synthesis:**
  * `POST /api/v1/characters/{id}/voice-sample` (upload speaker training files).
  * `POST /api/v1/scenes/{id}/audio/generate` (synthesize text dialogue).
* **Timeline Rendering:**
  * `POST /api/v1/scenes/{id}/stitch` (stitch scene components).
  * `GET /api/v1/render/jobs/{id}` (tracks compile execution progress).

### 4.2 WebSockets Channels
* **Endpoint:** `ws://localhost:8000/api/v1/ws/projects/{project_id}`
* **Payload:** Broadcasts rendering progress ticks and scene locks releases in real-time.

---

## 5. Queue Architecture & GPU Scheduling

We segment task queues to prevent long-running video compiles from delaying responsive user requests:

1. **`realtime_queue` (High Priority - 10):** Real-time UI previews, short TTS dialogue lines, and script parsing. Routes to CPU/GPU workers with target latencies < 2 seconds.
2. **`media_queue` (Medium Priority - 5):** Storyboard image renders and video clip generations. Target latencies < 30 seconds.
3. **`batch_queue` (Low Priority - 1):** Timeline compiles, video stitching, audio mixing, and subtitle burning. Target latencies < 10 minutes.

### GPU Autoscaling Policy
The Kubernetes cluster utilizes KEDA to monitor the queue depth inside Redis, dynamically scaling spot GPU instance pools (NVIDIA A10G/A100) based on task volume.

---

## 6. Media Generation & Processing Pipelines

### 6.1 Speech Synthesis (TTS) & Cloning
* **Vocal Extraction (Demucs):** Enrolled voice clips are denoised by a Demucs worker to strip background interference, saving a clean vocal profile.
* **Segmented Synthesis:** Screenplay dialogue strings are split into sentences by a tokenizer prior to TTS inference. Chunks are generated in parallel and stitched back together using cross-fade filters to prevent sudden gaps or glitches.
* **Deepfake Safeguard (AudioSeal):** Generated audio is run through Meta's AudioSeal watermarker to embed tracking markers.

### 6.2 Subtitles Alignment
* Subtitle Studio utilizes **WhisperX** forced-alignment models, matching audio files to text inputs to compile timed word-level offsets.
* Text blocks are formatted based on cinematic spacing standards (maximum 42 characters per line, maximum 2 lines per subtitle card).

### 6.3 FFmpeg Stitching Complexities
Workers compile timelines using complex FFmpeg script wrappers:
* Standardizes all video resolutions and crop ratios to project targets.
* Mixes character audio dialogues using delay values to align them with visual cuts:
  ```bash
  ffmpeg -i track1.wav -i track2.wav -filter_complex "[0]adelay=1500|1500[a1];[1]adelay=4200|4200[a2];[a1][a2]amix=inputs=2[aout]" -map "[aout]" mix.wav
  ```
* Hardcodes karaoke-style subtitles using the `subtitles` filter with custom styling options.

---

## 7. Plugin & MCP Adapter Framework

The platform supports third-party extensibility through abstract Python and TypeScript classes:

```python
class FilmAIPlugin(ABC):
    @abstractmethod
    def get_manifest(self) -> Dict[str, Any]:
        """Returns plugin configuration metadata, scopes, and properties."""
        pass

    @abstractmethod
    async def execute(self, action: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        """Triggers specific plugin actions (e.g., custom voice generation)."""
        pass
```

### Model Context Protocol (MCP)
An integrated MCP server runs within the orchestrator gateway, exposing workspace tools to external AI agents (e.g., Cursor, Claude Code) using JSON-RPC interfaces.

---

## 8. Role-Based Access Control (RBAC)

The platform enforces permissions hierarchies across Organizations, Workspaces, and Projects.

### Roles Matrix
* **Owner:** Holds absolute permissions including tenant deletion, billing, and contract management.
* **Admin:** Manages user memberships, configures API integrations, and overrides locks.
* **Manager:** Can create projects, edit screenplays, and trigger rendering tasks.
* **Editor:** Trims video and audio on the timeline and previews compositions.
* **Translator:** View-only access to timelines, write-only access to translations.
* **Voice Actor:** Access is limited to voice print enrollment and consent signing.
* **Reviewer:** View-only access to timelines, write-only access to comments.
* **Guest:** Access is limited to specific shared projects.
* **API Key:** Scoped access tokens for external pipelines.

---

## 9. Phase-by-Phase Development Roadmap

### Phase 1: Platform Foundation & Core Setup
* **Features:** Auth profiles, tenant scopes, project dashboard creation.
* **Database:** Initial Postgres tables, Alembic migrations, Drizzle models.
* **API:** Auth endpoints, projects GET/POST.
* **Frontend:** Workspace shell layout, Axios API wrapper.
* **Backend:** FastAPI base server setup, JWT validation middleware.
* **AI:** Agent SDK integration, preflight health verification.
* **Testing:** Pytest routing checks, Vitest component tests.
* **Deployment:** Postgres and Redis local compose file.

### Phase 2: Screenplay & Dialogue Assistant
* **Features:** Fountain screenplay parser, character dashboard, scene editor locking.
* **Database:** Scenes, characters, scripts tables, pgvector index.
* **API:** Ingestion endpoints, lock controls, character CRUD.
* **Frontend:** Split-pane editor, sidebar details list.
* **Backend:** Fountain parser parsing code, Redis lock manager.
* **AI:** Screenplay Analysis Agent, character profile embeddings.
* **Testing:** Parser formatting tests, concurrent lock conflict simulation tests.
* **Deployment:** S3 uploads cache layout.

### Phase 3: Speech Synthesis & Voice Cloning
* **Features:** Voice cloning enrollment, character dialogue TTS, timeline preview waveform player.
* **Database:** Audio tracks schema, consent checks verification status indicators.
* **API:** Voice print enrollment, dialog synthesis trigger, status checks.
* **Frontend:** Audio preview playhead, consent recording modal.
* **Backend:** Celery realtime queue worker, AudioSeal watermark generator, audio normalization.
* **AI:** XTTS model worker, SNR validation checks.
* **Testing:** Synthesis quality checks, biometric consent checks.
* **Deployment:** GPU Docker containers, S3 private data bucket.

### Phase 4: Storyboarding & Video Diffusion
* **Features:** Storyboard prompt generator, camera movement config, video clip generation.
* **Database:** Storyboards, video clips tables.
* **API:** Storyboard generate POST, video assets generate POST.
* **Frontend:** Storyboard grid dashboard, camera pan/zoom config sliders.
* **Backend:** Celery media queue worker, GPU model VRAM swap manager.
* **AI:** Storyboard prompt generator agent, SVD model adapter.
* **Testing:** Storyboard prompt consistency verification, queue failover checks.
* **Deployment:** Kubernetes KEDA autoscaling rules, spot GPU instance pools.

### Phase 5: Timeline Canvas & Enterprise Launch
* **Features:** Canvas timeline editor (video, audio, subtitle tracks), subtitle style customizer, video stitching exports, billing balances tracking.
* **Database:** Subtitles schema, billing ledgers transactional tables.
* **API:** Timeline stitch compile trigger, WebSocket status stream, Stripe hooks.
* **Frontend:** Visual timeline track UI, dynamic rendering progress indicator.
* **Backend:** Celery batch queue worker, FFmpeg composition, Stripe billing ledger validation.
* **AI:** Whisper alignment task worker, subtitle translation agent.
* **Testing:** Playwright end-to-end integration tests, billing ledger transaction tests.
* **Deployment:** Helm deployment charts, Prometheus metrics, Grafana dashboards.

---

## 10. Security & Compliance Protocols
* **Voice Consent Verification:** Enrolls voice prints only after speakers record dynamic verification phrases, validating speaker identity against training samples.
* **AES-256-GCM Encryption:** Encrypts third-party API tokens and key credentials prior to database insertion.
* **Sandboxed Isolation:** Executes third-party plugins in separate subprocess sidecar containers, limiting CPU/memory bounds using cgroups, and running frontend timeline plugins in browser WebAssembly (WASM) environments.
* **Telemetry Targets:** Exposes metric APIs to Prometheus (`filmai_queue_depth`, `filmai_gpu_utilization`, `filmai_credit_burn_rate`) mapped to Grafana dashboards.
