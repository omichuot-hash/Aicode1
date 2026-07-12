# FilmAI Studio: Architectural Taxonomy & Directory Map

This specification maps the modules and packages of the enterprise AI Filmmaking platform.

---

## 1. Directory Blueprint

```
Core Platform
├── Workspace                — [enterprise.py](file:///c:/Ai%20studio/services/orchestrator/routes/enterprise.py) & [WorkspaceHeader.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/WorkspaceHeader.tsx)
├── AI Provider Center       — [ai_providers.py](file:///c:/Ai%20studio/services/orchestrator/routes/ai_providers.py) & latency metrics checks
├── Agent Runtime            — [workflows.py] DAG pipeline engines
├── Asset Manager            — [projects.py] MediaAsset catalog uploads & [AssetSidebar.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/AssetSidebar.tsx)
├── Render Queue             — [rendering.py] Celery split-and-stitchConcatenation logic
├── Timeline Engine          — Multitrack sequencer tracks matching playhead coordinates
└── Collaboration            — Drizzle concurrency table locks & comments review

Creative Apps
├── Script Studio            — [scripts.py](file:///c:/Ai%20studio/services/orchestrator/routes/scripts.py) Fountain screenplay editors & [ScreenplayEditor.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/ScreenplayEditor.tsx)
├── Storyboard Studio        — [projects.py] Storyboard generator proxies & [StoryboardPanel.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/StoryboardPanel.tsx)
├── Character Studio         — [characters.py] profile mappings & visual seed lock limits
├── Voice Studio             — XTTS sub-second normalizer engines & biometric consent validators
├── Subtitle Studio          — Live CPS speedometers, diarization color maps & [QCDashboard.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/QCDashboard.tsx)
└── Video Studio             — Runway/Luma/SVD diffusion motion triggers
```

---

## 2. Component Design Principles
1. **Clean Architecture Separation:** Frontend modules communicate exclusively with REST routers using type-safe Pydantic objects.
2. **Backward Compatibility Guarantee:** Extending tables (e.g. `screenplays`) preserves existing modules (such as scene-level `scripts`) without schema modifications.
3. **Responsive Aesthetics:** Dark glassmorphic panels and responsive grids ensure compatibility across modern viewports.
