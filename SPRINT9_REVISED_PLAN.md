# Engineering Plan: Sprint 9 Revised - Enterprise AI Platform Redesign

This plan details the roadmap to transform FilmAI Studio into a shared Enterprise AI Platform.

---

## 1. Goal
Redesign the codebase by implementing a shared platform layer (AI Provider Center, Agent Runtime, Workflow DAG Engine, Asset System, and Project Workspaces) supporting all future AI creative studios.

---

## 2. Platform Deliverables

### Phase 1: Database Migrations (Shared Layer schemas)
- Add version lineages parameters to `media_assets` (JSONB metadata indexes).
- Integrate dynamic fallback rules inside `ai_providers` settings.
- Model python representations in `models.py`.

### Phase 2: AI Provider Center & Cost telemetry
- Expose `/ai-providers/call` router executing LLM prompts with automatic failovers.
- Record credit deductions inside `billing_ledger` for every model execution.

### Phase 3: Agent Runtime Adapters
- Build `DirectorAgent` and `ScreenwriterAgent` configurations parsing screenplay layouts.

### Phase 4: Workflow DAG Engine
- Implement Celery tasks chaining multiple steps (Fountain parsing -> Storyboard generation -> TTS Audio synthesis).

### Phase 5: Asset System Indexing
- Expose search endpoints `/assets/search` query tagging parameters.

---

## 3. Implementation Checklist

### Phase 9.1: Platform Backend Routers
- [ ] Implement `AIProviderCenter` (credentials failovers and telemetry trackers) in `provider_center.py`.
- [ ] Build `AgentRuntime` and class definitions in `agent_runtime.py`.
- [ ] Implement `WorkflowEngine` scheduling task graph trees in `workflow_engine.py`.
- [ ] Expose `/api/v1/assets/search` querying metadata tags.

### Phase 9.2: Front-end Platform Consoles
- [ ] Connect dashboard search bars querying general assets.
- [ ] Build workflow monitor interfaces displaying task graph execution maps.
- [ ] Run typescript type compiler and Next.js builds.
