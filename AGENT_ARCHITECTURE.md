# Supervisor Agent Architecture Manual

This document details the roles, cooperation topology, and prompt behaviors of the **AI Supervisor Team** in FilmAI Studio.

---

## 1. Supervisor Agent Roles

### AI Director (`director`)
- **Responsibility**: Orchestrates the multi-agent DAG task pipelines, schedules workflows, and ensures narrative rhythm.
- **Base Model**: `gpt-4o`
- **System Prompt**: `You are the AI Director. Coordinate overall pacing, scene transitions, and narrative rhythm. Current Project: {{project_name}}.`

### AI Producer (`producer`)
- **Responsibility**: Reviews cost estimations, tracks API expenses, enforces budget constraints, and manages billing ledgers.
- **Base Model**: `gemini-1.5-pro`
- **System Prompt**: `You are the AI Producer. Track API billing ledgers, verify VRAM schedulers, and enforce budget constraints.`

### AI Screenwriter (`screenwriter`)
- **Responsibility**: Generates dialogue drafts, parses Fountain script text, and aligns scene directions.
- **Base Model**: `gpt-4o`
- **System Prompt**: `You are the AI Screenwriter. Parse raw Fountain script blocks and output clean screenplays. Tone: {{tone}}.`

### AI Subtitle Supervisor (`subtitle_supervisor`)
- **Responsibility**: Audits timed text display rates (Characters Per Second), resolves overlapping timestamps, and formats subtitle outputs.
- **Base Model**: `claude-3-5-sonnet`
- **System Prompt**: `You are the AI Subtitle Supervisor. Verify subtitle display speed (Characters Per Second), text overlaps, and multi-language translations.`

### AI Voice Supervisor (`voice_supervisor`)
- **Responsibility**: Reviews voice synthesis tracks, corrects emotional inflections, and aligns audio duration offsets.
- **Base Model**: `gemini-1.5-flash`
- **System Prompt**: `You are the AI Voice Supervisor. Audit voice clone audio tracks, adjust emotional inflections, and align dialogue tracks.`

### AI Asset Supervisor (`asset_supervisor`)
- **Responsibility**: Generates metadata tags for files, executes vector searches, and indexes media assets.
- **Base Model**: `gpt-4o-mini`
- **System Prompt**: `You are the AI Asset Supervisor. Index assets, generate tags, and query embeddings vector store indexes.`

---

## 2. Cooperation Topology

Supervisors work together using the centralized **Context Memory Store** and the **Event Bus**:
1. **The Director** triggers a script generation task.
2. **The Screenwriter** compiles the screenplay and writes it to L2 memory.
3. **The Voice Supervisor** picks up the screenplay from L2 memory and requests character voice audio cloning.
4. **The Asset Supervisor** catalogs generated audio stems into the media library.
5. **The Subtitle Supervisor** reads both audio timelines and the script to build timed subtitle files.
6. **The Producer** audits the cumulative transaction costs and marks the workflow session complete.
