# System Architecture Specification

This document provides a comprehensive technical overview of the FilmAI Studio system architecture, monorepo structure, and communication protocols.

## 1. Architectural Principles
* **Separation of Concerns:** Clear demarcation between UI presentation, agentic orchestration, and heavy asset generation services.
* **Asynchronous Execution:** All long-running operations (voice cloning, image rendering, video generation, and stitching) must run in background workers.
* **Failover Resilience:** Support dynamic model swapping, retries, and offline fallbacks for third-party AI APIs.
* **Monorepo Design:** Single-repository workflow orchestrating modular JavaScript/TypeScript apps and Python-based microservices.

## 2. Technical Stack Matrix
* **Monorepo Manager:** pnpm + Turborepo
* **Web UI Dashboard:** Next.js 15 (App Router), TypeScript, Tailwind CSS, Shadcn/ui (UI kit)
* **Orchestrator Gateway:** FastAPI (Python 3.11), SQLAlchemy, Drizzle ORM/Prisma schema models
* **Job Scheduler:** Redis + Celery / Python Task queue
* **Audio Engine:** PyTorch, FastAPI, TTS models (OmniVoice basis)
* **Video Composition:** FFmpeg, OpenCV, Python video-editing SDKs

## 3. High-Level System Component Diagram

```mermaid
graph TD
    subgraph Client Layer
        Web[Next.js Frontend Client]
    end

    subgraph API & Gateway Layer
        Orch[FastAPI Gateway Orchestrator]
    end

    subgraph Data & Queue Layer
        Cache[(Redis Cache & Queue)]
        DB[(PostgreSQL + pgvector)]
    end

    subgraph Background Workers
        Worker[Celery Task Worker]
    end

    subgraph Specialized AI Services
        TTS[Voice Engine Service]
        Vid[Video Synthesis Service]
        LLM[Agent SDK - Gemini / LLM]
    end

    subgraph Object Storage
        S3[(AWS S3 / Local MinIO)]
    end

    Web <-->|REST / WebSockets| Orch
    Orch <--> DB
    Orch <--> Cache
    Orch -->|Enqueues Tasks| Cache
    Worker <-->|Pulls Tasks| Cache
    Worker -->|Inference / Sync| TTS
    Worker -->|Inference / Sync| Vid
    Worker -->|Text Prompting| LLM
    TTS -->|Persists Audio| S3
    Vid -->|Persists Video| S3
```

## 4. Multi-Agent System Design
We employ a workflow composed of four primary agents:
1. **Screenplay Agent:** Accepts high-level themes or books, outputs a screenplay formatted in industry standard syntax (sluglines, action, characters, dialog).
2. **Storyboard Agent:** Evaluates the screenplay's visual descriptors and outputs detailed prompt cards for image/video generation.
3. **Voice Director Agent:** Assigns speakers, adjusts vocal prompts (emotion, speed, tone), and schedules voice generations.
4. **Director/Editor Agent:** Creates composition maps detailing cut timing, overlay placements, audio mixing levels, and subtitle alignment.

## 5. Directory Organization Mapping
The project codebase is organized as follows:
* `apps/web`: Next.js web application (studio canvas, project manager, audio/video preview).
* `packages/ui`: Unified layout tokens, buttons, sliders, timeline grids.
* `packages/db`: Drizzle models, DB migration tooling.
* `packages/agent-sdk`: Core LLM wrappers, prompting definitions, and tools.
* `services/orchestrator`: Core backend, schema mappings, auth, project APIs.
* `services/voice-engine`: Local voice-cloning models, voice synthesis FastAPI.
* `services/video-render`: Image generation, video generation scripts, FFmpeg assembler.
* `prompts/`: Versioned YAML-based LLM system and user prompt templates.
* `storage/`: Directory for media caching during local development.
