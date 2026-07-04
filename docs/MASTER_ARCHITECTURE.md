# Master Architecture Specification

This document serves as the **Single Source of Truth** for the FilmAI Studio enterprise platform. It details the complete architecture, data flow, queue scheduling, security profiles, billing frameworks, and service boundaries.

---

## 1. System Vision & Architecture Topology

FilmAI Studio is designed as an event-driven, microservices-based monorepo that separates real-time user workspace interactions from computationally heavy, asynchronous AI generation workloads.

```mermaid
graph TD
    %% User Layer
    User[Editor / Producer Workspace] -->|HTTPS / WSS| WebApp[Frontend App: Next.js 15]

    %% Gateway & Orchestration
    WebApp -->|Reverse Proxy| Gateway[API Gateway & Router: FastAPI]
    Gateway -->|Read/Write| RDB[(PostgreSQL + pgvector)]
    Gateway -->|Lock / Session| Cache[(Redis Session & Lock Cache)]

    %% Queue Layer
    Gateway -->|Enqueue Task| RedisQueue[(Redis Priority Queues)]
    
    %% Workers
    RedisQueue -->|Pull High Priority| WorkerH[Celery Worker: CPU/GPU High]
    RedisQueue -->|Pull Batch Priority| WorkerB[Celery Worker: CPU/GPU Batch]

    %% Specialized Engines
    WorkerH -->|TTS Generation| VoiceEngine[Voice Service: TTS & Cloning]
    WorkerH -->|Fast Scripting| ScriptAgent[Agent SDK: Gemini API]
    WorkerB -->|Video Diffusion| VideoEngine[Video Render Service]
    WorkerB -->|Stitching / Rendering| FFmpegEngine[FFmpeg Composition Engine]

    %% Storage & CDN
    VoiceEngine -->|Save Audio| S3[(S3 Object Storage)]
    VideoEngine -->|Save Video| S3
    FFmpegEngine -->|Save Movie| S3
    S3 -->|Distribute| CDN[CloudFront CDN]
    CDN -->|Stream Asset| WebApp
```

---

## 2. Core Service Modules

### 2.1 User, Workspace & Team Collaboration
* **Team Workspace Isolation:** Multi-tenant account boundaries. A `tenant_id` scopes all projects, characters, custom models, and uploaded assets.
* **Scene-Level Dynamic Locking:** To prevent overwrite conflicts when multiple editors work on the same screenplay, the backend employs a Redis-backed locking mechanism. When an editor clicks into a Scene:
  1. Frontend sends a `POST /scenes/{id}/lock` request.
  2. Redis sets a key `scene_lock:{scene_id}` with a TTL of 30 seconds, associated with the user's session ID.
  3. While locked, other users requesting write privileges receive a `409 Conflict` error.
  4. The client keeps the lock active using a WebSocket heartbeat signal every 15 seconds.

### 2.2 Billing, Credits & Usage Tracking
* **Credit Balance Ledger:** Generation operations (TTS character counts, Video rendering duration, LLM token counts) are charged to the Workspace balance.
* **Pre-Flight Validation Check:** Before enqueueing a task:
  1. The API Gateway queries the balance table: `SELECT credits FROM workspaces WHERE id = x;`.
  2. The system estimates the credit cost of the request (e.g., 5-second video = 50 credits).
  3. If credits are insufficient, the task is rejected with `402 Payment Required`.
* **Execution Charge:** Once a rendering job succeeds, the Celery worker reports the exact resource usage. The Orchestrator deducts credits in a database transaction:
  ```sql
  UPDATE workspaces 
  SET credits = credits - :actual_cost 
  WHERE id = :workspace_id AND credits >= :actual_cost;
  ```

### 2.3 Agentic Orchestration Engine (MCP Core)
* **Model Context Protocol (MCP) Integration:** LLM agents act through tools exposed by the MCP host interface. Agents call operations like `list_project_assets`, `write_script_scene`, and `request_voice_sample` using JSON-RPC formats.
* **Structured Prompts:** System prompts are versioned YAML files containing:
  ```yaml
  name: ScriptAnalyst
  temperature: 0.2
  max_tokens: 4096
  system_instructions: |
    You are a screenplay analysis agent. Extract emotional peaks, sluglines, and scene boundaries.
  ```

### 2.4 Speech Synthesis (TTS) & Zero-Shot Cloning
* **Vocal Extraction (Demucs):** Enrolled voice clips are denoised by a Demucs worker to strip background interference, saving a clean vocal profile.
* **Embedding Model (XTTS/Bark):** Autoregressive models receive text strings alongside the speaker's multi-dimensional latents.
* **Deepfake Safeguard (AudioSeal):** Generated WAV/MP3 files are run through Meta's AudioSeal watermarker, embedding an invisible, high-strength digital signature tracking workspace attribution.

### 2.5 Timeline Canvas & Video Compositor
* **Timeline Schema:** Stored as chronological audio, video, and text layers offset from the start of the scene (`time_offset` in milliseconds).
* **Composition Assembler:** Coordinates audio mix paths and video cuts into a unified asset.

---

## 3. Queue Architecture & GPU Scaling Patterns

### 3.1 Celery / Redis Priority Queue Layout
We segment tasks into three distinct queues to prevent heavy video renders from blocking fast voice generation requests:

| Queue Name | Priority Level | Worker Type | Target Latency | Task Types |
| :--- | :--- | :--- | :--- | :--- |
| `realtime_queue` | High (10) | CPU / GPU | < 2 seconds | UI previews, short TTS dialogs, script parsing |
| `media_queue` | Medium (5) | GPU | < 30 seconds | Storyboard sketches, short video generation clips |
| `batch_queue` | Low (1) | GPU (Large VRAM) | < 10 minutes | Final movie composition, multi-channel stitching |

### 3.2 GPU Autoscaling & VRAM Offloading Policy
* **VRAM Offloading:** Python workers run an active model scheduler. If a GPU worker receives a TTS task while loaded with a Whisper model, it dumps the Whisper weights to host memory (RAM) and loads the TTS weights using `model.to("cuda")` calls.
* **Autoscaling Mechanics:** Kubernetes clusters use the KEDA (Kubernetes Event-driven Autoscaling) operator. KEDA monitors the queue depth inside Redis:
  * If `media_queue` length > 10, provision A10G GPU nodes.
  * If queue lengths remain at 0 for 5 minutes, scale GPU pods to 0.

---

## 4. Database & Vector Index Design

### 4.1 Relational & Vector ER Models
* Database: PostgreSQL (with `pgvector` extension enabled).
* Indexing Strategy: HNSW indexes for high-speed similarity search of screenplay text blocks and character personalities.

```mermaid
erDiagram
    TENANTS ||--o{ WORKSPACES : registers
    WORKSPACES ||--o{ USERS : members
    WORKSPACES ||--o{ PROJECTS : manages
    WORKSPACES ||--|| BILLING_LEDGER : tracks
    PROJECTS ||--o{ SCENES : contains
    SCENES ||--o{ AUDIO_TRACKS : includes
    SCENES ||--o{ VIDEO_CLIPS : includes
    SCENES ||--o{ TIMELINE_TRACKS : coordinates
```

### 4.2 Database Optimization
* **Connection Pooling:** We place **PgBouncer** in front of PostgreSQL, running in transaction pooling mode to handle transient worker connection requests.
* **Database Partitioning:** The `audio_tracks` and `video_clips` tables are partitioned by `workspace_id` to speed up asset scans.

---

## 5. Subtitle & Timed-Text Flow

```
[ Dialogue Text ] + [ Generated Dialogue WAV ]
                    |
                    v
      [ Forced Alignment Engine (WhisperX) ]
                    |
                    v
    [ Word-Level Timestamp JSON Object ]
      (e.g., {"word": "hatch", "start": 1.45, "end": 1.82})
          /                                   \
         v                                     v
  [ WebVTT / SRT Exporter ]             [ FFmpeg Styling Layer ]
  (Used in browser player)               (Hardcoded karaoke highlights)
```

1. **Alignment:** The subtitle service receives audio files and corresponding script dialogue strings. It runs them through WhisperX forced-alignment models.
2. **Segmentation:** Group words into cards (max 42 characters, max 2 lines, min 1 second duration).
3. **Dynamic Highlights:** Timestamps map active words to CSS animation parameters on the frontend, enabling synchronized subtitle displays during preview.

---

## 6. End-to-End Rendering Pipeline

The rendering engine is built around a customized Python wrapper for **FFmpeg** and **OpenCV** that compiles scenes from timeline tracks.

### 6.1 Stitching & Composition Steps
1. **Source Asset Preparation:** Celery workers download all audio, video, and image assets from S3 storage to a local scratch folder.
2. **Aspect Ratio Standardization:** Video assets are transcoded to match the project's target dimensions (e.g., cropping 16:9 to fit 9:16 vertical layouts) using FFmpeg scale filters:
   ```bash
   ffmpeg -i clip.mp4 -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920" output.mp4
   ```
3. **Dialogue Mixer:** Multiple character dialogue tracks are mixed using timestamp offsets (`delays` filter) to prevent overlapping lines:
   ```bash
   ffmpeg -i track1.wav -i track2.wav -filter_complex "[0]adelay=2000|2000[a1];[1]adelay=5000|5000[a2];[a1][a2]amix=inputs=2[aout]" -map "[aout]" mix.wav
   ```
4. **Transition Assembly:** Sequential video clips are stitched together using fade filters (e.g. crossfade transitions).
5. **Final Render:** Video tracks, mixed dialogue, background audio, and subtitle streams are combined and exported as high-profile H.264/AAC MP4 files.

---

## 7. Plugin & MCP Server Framework

FilmAI Studio is designed for extensibility, allowing developers to register custom generation engines or agentic capabilities.

```
                  +----------------------------------+
                  |  FilmAI Studio Core Application  |
                  +----------------------------------+
                                   |
                  +----------------------------------+
                  |     Plugin SDK Interface Class   |
                  +----------------------------------+
                     /             |              \
                    v              v               v
            [ TTS Plugin ]  [ Video Plugin ]  [ MCP Tool Server ]
            (e.g. ElevenLabs) (e.g. Runway)   (e.g. GitHub Agent)
```

### 7.1 Python Plugin Registration
All custom AI backends subclass the `BasePlugin` class. On startup, the system searches the `packages/` and `references/` folders, dynamically loading conforming subclasses.

```python
class BasePlugin:
    def __init__(self, config: dict):
        self.config = config

    async def initialize(self) -> bool:
        """Runs preflight checks, verifying model paths or GPU access."""
        raise NotImplementedError

    async def execute(self, payload: dict) -> dict:
        """Executes the plugin action (e.g. voice cloning, frame synthesis)."""
        raise NotImplementedError
```

### 7.2 MCP Server Setup
A dedicated Model Context Protocol (MCP) server runs inside the orchestrator gateway, exposing the platform's video orchestration tools to external clients (such as Claude Code or Cursor) using standardized JSON-RPC protocols.

---

## 8. Security & Deepfake Safeguard Strategy

### 8.1 Biometric Voice Consent Verification
* Users enrolling a new voice profile must upload a consent audio sample reciting a verification phrase: *"I consent to FilmAI Studio generating cloned copies of my voice."*
* The voice service runs voice signature comparison checks to verify that the consent statement matches the identity profile of the enrolled speaker files.

### 8.2 Security Headers & Encryption Specs
* **CORS Settings:** Access is locked to verified frontend domains.
* **Data Encryption:** Secret API credentials and token keys are encrypted using AES-256-GCM algorithms before database insertion.

---

## 9. Enterprise Deployment & Telemetry

### 9.1 Prometheus Metric Targets
* `filmai_queue_depth`: Tracks queued jobs in Redis, categorized by queue name.
* `filmai_gpu_utilization`: Monitors GPU load and temperature statistics.
* `filmai_credit_burn_rate`: Measures platform credit consumption.

### 9.2 Kubernetes Node Selectors
Pods requiring ML libraries are mapped to GPU-capable nodes using standard labels:
```yaml
nodeSelector:
  cloud.google.com/gke-gpu: "true"
  nvidia.com/gpu-type: "NVIDIA-A100-SXM4-40GB"
```
