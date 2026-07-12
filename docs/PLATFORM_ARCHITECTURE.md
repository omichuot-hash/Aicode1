# FilmAI Studio: Shared Enterprise AI Platform Architecture

This document describes the unified platform layer designed to support all creative filmmaking applications in FilmAI Studio.

---

## 1. Clean Architecture Pillars

FilmAI Studio is structured with a decoupled, domain-driven architecture. The Core Platform provides standard services (credentials, task scheduling, asset versioning, telemetry tracking) that any creative app can leverage.

```
┌────────────────────────────────────────────────────────┐
│                     CREATIVE APPS                      │
│   Script   │  Storyboard  │  Voice  │ Subtitle │ Video │
└───────────────────────┬────────────────────────────────┘
                        │ (Queries API & Schemas)
                        ▼
┌────────────────────────────────────────────────────────┐
│                 SHARED PLATFORM LAYER                  │
│  Provider Center  │  Agent Runtime  │ Workflow Engine   │
├───────────────────┴─────────────────┴──────────────────┤
│           Asset System      │      Workspace Manager   │
└───────────────────────┬────────────────────────────────┘
                        │ (Queries DB & Models)
                        ▼
┌────────────────────────────────────────────────────────┐
│                    DATABASE STORAGE                    │
│      PostgreSQL (Drizzle ORM & SQLAlchemy Models)       │
└────────────────────────────────────────────────────────┘
```

---

## 2. Core Subsystems

### 2.1 AI Provider Center
- Enforces secure encryption boundaries over API tokens.
- Manages automatic LLM failovers (e.g. Claude -> OpenAI -> Gemini) and records token consumption to transactional ledgers.

### 2.2 Agent Runtime
- Standardizes multi-agent configurations and emotional persona profiles.
- Supports screenwriter, voice synthesis, subtitle QA, and clip layout planners.

### 2.3 Workflow Engine
- Implements dynamic Task Graph (DAG) executors to run multi-step creative pipelines in background tasks.
- Tracks background worker health, task queues retries, and publishes status telemetry.

### 2.4 Asset System
- A global assets library cataloging files (images, audio, video, screenplay documents) with rich metadata and full version histories.

### 2.5 Project Workspace
- Enables multi-project tenancy, scene groupings splits, and collision locks.
