# Monorepo Folder Structure

This document outlines the complete directory layout and empty files created to establish the workspace scaffolding for FilmAI Studio.

```
c:/Ai studio/
├── apps/
│   └── web/
│       ├── src/
│       │   ├── app/
│       │   │   ├── globals.css
│       │   │   ├── layout.tsx
│       │   │   └── page.tsx
│       │   └── components/
│       │       └── ui/
│       │           └── button.tsx
│       ├── next.config.ts
│       ├── package.json
│       ├── postcss.config.mjs
│       ├── tailwind.config.ts
│       └── tsconfig.json
├── assets/
├── docs/
│   ├── AI-PROVIDERS.md
│   ├── API.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── DEPLOYMENT.md
│   ├── DESIGN_DECISIONS.md
│   ├── FOLDER_STRUCTURE.md
│   ├── MASTER_ARCHITECTURE.md
│   ├── PROJECT.md
│   ├── ROADMAP.md
│   ├── SECURITY.md
│   ├── SUBTITLE.md
│   ├── TTS.md
│   ├── VIDEO.md
│   └── WORKFLOW.md
├── models/
├── packages/
│   ├── agent-sdk/
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   └── mcp-client.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── db/
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   └── schema.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── ui/
│       ├── src/
│       │   ├── index.ts
│       │   └── timeline.tsx
│       ├── package.json
│       └── tsconfig.json
├── prompts/
│   ├── script_agent.yaml
│   ├── storyboard_agent.yaml
│   └── voice_agent.yaml
├── references/
├── scripts/
│   ├── db-migrate.sh
│   └── setup.sh
├── services/
│   ├── orchestrator/
│   │   ├── routes/
│   │   │   ├── projects.py
│   │   │   ├── scenes.py
│   │   │   └── voice.py
│   │   ├── tasks/
│   │   │   ├── composition.py
│   │   │   └── worker.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── main.py
│   │   └── pyproject.toml
│   ├── video-render/
│   │   ├── diffusion.py
│   │   ├── ffmpeg_stitch.py
│   │   ├── main.py
│   │   ├── pyproject.toml
│   │   └── storyboard.py
│   └── voice-engine/
│       ├── cloning.py
│       ├── main.py
│       ├── pyproject.toml
│       └── synthesis.py
├── storage/
├── .gitignore
├── docker-compose.yml
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```
