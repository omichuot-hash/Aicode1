# FilmAI Studio: Module Dependencies Map

This document defines the structural relationship, data flow, and gRPC/REST network boundaries between the modules of the SaaS platform.

```mermaid
graph TD
    %% Base Layer
    API[AI Provider Center] -->|Decrypts Tokens| DB[(PostgreSQL Database)]
    AUTH[Team Workspace & Auth] -->|Scopes Access| DB
    BILL[Billing & Ledger] -->|Validates Credits| AUTH

    %% Data & Assets
    ASSET[Asset Library] -->|Persists URLs| DB

    %% Creative Studios
    STORY[Story Studio] -->|Outputs Screenplay script| ASSET
    CHAR[Character Studio] -->|Defines voice & seed embeddings| ASSET
    PROMPT[Prompt Studio] -->|Generates prompt visual descriptions| STORY

    %% Media Studios
    IMAGE[Image Studio] -->|Generates storyboards| PROMPT
    VIDEO[Video Studio] -->|Generates shot clips| IMAGE
    VOICE[Voice Studio] -->|Synthesizes speech| CHAR

    %% Timed Text
    SUB[Subtitle Studio Pro] -->|Aligns audio & text| VOICE
    SUB -->|Queries| TM[(Translation Memory & Glossary)]

    %% Compositor Layer
    TIME[Timeline Studio] -->|Aligns layers| SUB
    TIME -->|Aligns layers| VIDEO
    TIME -->|Aligns layers| VOICE
    
    %% Engine Layer
    WF[Workflow Engine] -->|Triggers DAG sequence| TIME
    RENDER[Render Engine] -->|Compiles final master MP4| TIME
    
    %% Gateway & Extensions
    ADMIN[Admin Console] -->|Monitors resource allocations| WF
    MARKET[Plugin Marketplace] -->|Injects gRPC sidecar tools| RENDER
```

## Module Dependency Table

| Target Module | Direct Dependencies | Purpose of Dependency |
| :--- | :--- | :--- |
| **Story Studio** | AI Provider Center, Asset Library | Parsing Fountain screenplays; saving raw script records. |
| **Character Studio** | Asset Library, AI Provider Center | Mapping custom voice prints; checking biometric consent profiles. |
| **Prompt Studio** | Story Studio, AI Provider Center | Converting script visual sluglines into structured camera prompts. |
| **Image Studio** | Prompt Studio, AI Provider Center | Renders reference storyboards from enhanced camera prompts. |
| **Video Studio** | Image Studio, AI Provider Center | Renders motion shot videos from static storyboards. |
| **Voice Studio** | Character Studio, AI Provider Center | Generates voiceover dialogue tracks from character profiles. |
| **Subtitle Studio Pro** | Voice Studio, Story Studio | Aligns synthesized voice WAV files to screenplay dialogue texts. |
| **Timeline Studio** | Video Studio, Voice Studio, Subtitle Studio Pro | Aligns chronological audio, video, and subtitle tracks. |
| **Render Engine** | Timeline Studio, Asset Library | Reads coordinates from timeline maps to compile master MP4. |
| **Workflow Engine** | Render Engine, Billing | Auto-deducts credits; executes background render pipelines. |
| **Plugin Marketplace**| Render Engine, Workflow Engine | Overrides render concatenation hooks with custom sidecars. |
| **Admin Console** | Workflow Engine, AI Provider Center | Inspects active task flows and monitors provider rate limits. |
