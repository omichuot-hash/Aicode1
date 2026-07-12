# FilmAI Studio Enterprise — Final Architecture Specification (v1.0)

This document details the folder structure, system components, and database models of the FilmAI Studio Enterprise platform.

---

## 1. Directory Tree & Folder Structure
```
c:/Ai studio
├── .github/workflows/          # CI/CD pipelines (GitHub Actions)
├── apps/
│   └── web/                    # React/Next.js frontend application
│       └── src/app/
│           ├── components/     # UI components (Security, Marketplace, Orchestration, Render Farm, Cloud)
│           └── page.tsx        # Dashboard workspaces layout router
├── packages/
│   └── db/                     # DB schemas and migrations manager
└── services/
    └── orchestrator/           # Backend python microservices gateway
        ├── infrastructure/     # Central core platforms engines (AI Runtime, Render Queue, Multi-Providers)
        ├── routes/             # REST segment endpoints
        └── tests/              # Python test modules
```

---

## 2. Core Service Abstractions
The platform is organized around 5 primary enterprise hubs, each using dedicated infrastructure classes to prevent duplicated business logic:

```mermaid
graph TD
    A[API Gateway main.py] --> B[Security Route security.py]
    A --> C[Marketplace Route marketplace.py]
    A --> D[AI Orchestration Route orchestration.py]
    A --> E[Render Farm Route render_farm.py]
    A --> F[Model Hub Route model_hub.py]
    
    D --> G[AI Orchestrator Engine]
    E --> H[Render Farm Engine]
    F --> I[Multi-Provider Engine]
```

1. **Security Hub**:
   - RBAC rules validations, multi-tenant organization layouts, audit action logging, SSO providers (Google, GitHub, Microsoft), JWT token rotations, and encrypted secret vault environments.
2. **Marketplace Hub**:
   - Multi-category template store (plugins, workflows, prompts, characters), semantic ratings searches, publisher analytics, and recursive dependency resolver graphs.
3. **AI Orchestration Hub**:
   - Unified supervisors agents runtime orchestrating `director`, `producer`, `screenwriter`, `subtitle_supervisor`, `voice_supervisor`, and `asset_supervisor` models. Uses L1/L2/L3 memory blocks and RAG text grounding indices.
4. **Distributed Render Farm**:
   - GPU VRAM and CPU core schedulers, task priority lists (`critical`, `high`, `medium`, `low`), distributed render caching, automatic retry backoffs, and Kubernetes autoscale pod orchestrators.
5. **Multi-Provider AI Platform**:
   - Integrated cloud/local providers (OpenAI, Gemini, Claude, DeepSeek, Qwen, Grok, Ollama, OpenRouter). Automatically routes queries based on Optimizer Policies (`cost`, `latency`, `hybrid`), checking endpoints health status and performing sequential pre-emption failover.
