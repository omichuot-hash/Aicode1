# FilmAI Studio Enterprise — Baseline Audit Report (Phase 0)

**Date**: 2026-07-25  
**Auditor**: Principal Engineer & CTO Team  
**Scope**: Full Monorepo Audit & Execution Verification  

---

## 1. Monorepo & Package Architecture Map

- **Package Manager**: **Bun v1.3.14** (Unified across root and workspaces; `bun.lock` present, zero npm lockfiles).
- **Workspaces**:
  - `apps/web`: Next.js 15.5.20 Frontend.
  - `packages/db`: Drizzle ORM PostgreSQL schema & migrations (`000` -> `015`).
  - `packages/agent-sdk`: Core TypeScript Agent SDK.
  - `packages/ui`: Shared UI components.
  - `services/orchestrator`: FastAPI Python Backend Orchestrator.
  - `services/video-render`: FFmpeg Video Render Engine.
  - `services/voice-engine`: Voice / Audio Processing Engine.

---

## 2. Baseline Test & Build Execution Matrix

| Subsystem | Command | Exit Code | Result | Evidence / Log Summary |
| :--- | :--- | :---: | :--- | :--- |
| **Bun Lockfile Sync** | `bun install --frozen-lockfile` | `0` | **PASS** | `Checked 134 installs across 213 packages (no changes)` |
| **Monorepo Linting** | `bun run lint` | `0` | **PASS** | Ran `tsc --noEmit` across all 4 packages (0 errors) |
| **Typecheck Gate** | `bun run typecheck` | `0` | **PASS** | Turbo typecheck passed across 4 packages |
| **Monorepo Build** | `bun run build` | `0` | **PASS** | Next.js 15.5 production bundle compiled successfully |
| **Bun Unit Tests** | `bun test tests/bun_workspace.test.ts` | `0` | **PASS** | 1 test passed across 1 file |
| **Python Backend Tests** | `python -m pytest services/orchestrator/tests/ -q` | `0` | **PASS** | 233 passed, 1 skipped (0 failures) |
| **Golden Corpus Parser** | `python -m pytest services/orchestrator/tests/test_golden_corpus.py` | `0` | **PASS** | 4/4 SRT, WebVTT, ASS round-trip tests passed |
| **Vietnamese QC Engine** | `python -m pytest services/orchestrator/tests/test_vietnamese_qc_engine.py` | `0` | **PASS** | 5/5 OTT QC rules passed |

---

## 3. Findings & Remediations Applied

1. **Package Manager Standardization (Phase 1)**:
   - Root `package.json` updated with `"packageManager": "bun@1.3.14"`.
   - Workspace scripts standardizing `bun run lint`, `bun run typecheck`, `bun run build`, and `bun test`.
2. **TypeScript Compilation Fix**:
   - Fixed `cps: float` -> `cps: number` in `apps/web/src/components/timeline/virtualized_subtitle_table.tsx`.
3. **CI/CD Workflow Fixes**:
   - Refactored `.github/workflows/production-pipeline.yml` to use `setup-bun@v2`, correct Docker contexts (`services/orchestrator/Dockerfile`), and correct Helm chart paths (`./helm/filmai-studio`).

---

## 4. Prioritized Action Backlog (P0 / P1 / P2)

- **P0**: Ensure end-to-end user journey (Login -> Project -> Upload -> Parse -> AI Translate -> Edit -> QC -> Render -> Download) is fully connected without mock fallbacks in production mode.
- **P1**: Maintain Docker Compose stack (`docker-compose.yml` and `docker-compose.prod.yml`) readiness for containerized deployments.
- **P2**: Maintain Helm chart templates and Kubernetes deployment manifests.
