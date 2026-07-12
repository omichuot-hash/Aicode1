# FilmAI Studio: Master Release Roadmap

This roadmap details the engineering sprints required to scale the FilmAI Studio platform into a comprehensive enterprise filmmaking system.

```
[Timeline Studio Complete] ──> [Sprint 7: Storyboard & Images] ──> [Sprint 8: Scripts & Characters] ──> [Sprint 9: Video Diffusion] ──> [Sprint 10: Parallel Renders] ──> [Sprint 11: Enterprise RBAC & Plugins]
```

---

## Roadmap Phases

### Sprint 7: Storyboard Studio & Image Generation
- **Goal:** Ingest script prompts to generate static storyboard reference cards via external diffusion endpoints (Fal.ai, SDXL).
- **Deliverables:**
  - AI prompt builder overlay panel.
  - Proxy routes to Fal.ai / SDXL API services.
  - Storyboard grid visualization console inside Asset Library tab.

### Sprint 8: AI Script Studio & Character consistency
- **Goal:** Provide Fountain-compliant text parsing screenplay editors and secure visual character seed locks.
- **Deliverables:**
  - Screenplay text editor supporting Fountain syntax.
  - Face vector embeddings matching database tables.
  - Character profiling console holding seed locks and voice XTTS configurations.

### Sprint 9: Video Generation & Scene Composer
- **Goal:** Transform static storyboard cards into dynamic short motion clips and synchronize lips movements with audio tracks.
- **Deliverables:**
  - External video diffusion APIs integration (Runway/Luma/SVD).
  - Mouth-shapes lip-sync synthesizer endpoints aligning voice samples.
  - Contextual clip preview canvas elements.

### Sprint 10: Render Queue & Cloud Rendering
- **Goal:** Accelerate preview compositions and master exports via parallelized split-and-stitch nodes.
- **Deliverables:**
  - Celery background worker tasks split by timeline scene breaks.
  - MP4 video stitcher executing parallel FFmpeg concatenation logic.
  - Cloud rendering status ledger panel.

### Sprint 11: Collaboration, Project Management & WASM Marketplace
- **Goal:** Scale the workspace permissions system and sandbox third-party plugin integrations.
- **Deliverables:**
  - SAML SSO, Workspace RBAC directory syncs.
  - Concurrency markers and sharing dashboard locks.
  - Sandboxed WASM adapters hosting third-party model plugins.
