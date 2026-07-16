from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.future import select

from services.orchestrator.database import engine, Base, AsyncSessionLocal, is_sqlite
from services.orchestrator import models, auth_utils
from services.orchestrator.config import settings
from services.orchestrator.routes import (
    auth, projects, dashboard, ai_providers, translation, subtitles, voice,
    rendering, enterprise, health, scripts, characters, storyboards, composer,
    pipelines, collaboration, marketplace_plugins, director, workflow_builder,
    render_farm, model_hub, asset_intelligence, training_center, analytics,
    cloud_infra, security, marketplace, orchestration, monitoring, dictionaries,
    subtitle_translation, translation_jobs, storage, assets, global_search,
    versions, prompt_library, batch_translation, workspace_audit_logs, scenes
)
from services.orchestrator.infrastructure.error_handler import register_studio_exception_handlers
from services.orchestrator.infrastructure.rate_limiter import RateLimitMiddleware


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handles startup and shutdown lifecycle events (FastAPI lifespan API)."""
    # ── STARTUP ──────────────────────────────────────────────────────────────
    # Start translation queue worker safely
    from services.orchestrator.chinese_vietnamese.queue_worker import translation_worker
    translation_worker.start()

    # 1. Initialize SQLite schema if using SQLite
    if is_sqlite:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    # 2. Seed Default Admin Account if users table is empty
    async with AsyncSessionLocal() as session:
        try:
            result = await session.execute(
                select(models.User).where(models.User.email == "admin@filmai.local")
            )
            admin_user = result.scalars().first()
            if not admin_user:
                from datetime import datetime, timezone
                now = datetime.now(timezone.utc).replace(tzinfo=None)

                # Create Admin
                hashed_pwd = auth_utils.hash_password("Password123!")
                new_admin = models.User(
                    email="admin@filmai.local",
                    password_hash=hashed_pwd,
                    role="Admin",
                    created_at=now,
                    updated_at=now
                )
                session.add(new_admin)
                await session.flush()

                # Create Admin's Workspace
                admin_workspace = models.Workspace(
                    name="Admin's Workspace",
                    credits=settings.DEFAULT_CREDITS,
                    created_at=now,
                    updated_at=now
                )
                session.add(admin_workspace)
                await session.flush()

                # Assign Admin to Workspace
                member_link = models.WorkspaceMember(
                    workspace_id=admin_workspace.id,
                    user_id=new_admin.id,
                    role="Owner",
                    created_at=now,
                    updated_at=now
                )
                session.add(member_link)

                # Ledger Topup record
                initial_grant = models.BillingLedger(
                    workspace_id=admin_workspace.id,
                    amount=settings.DEFAULT_CREDITS,
                    transaction_type="topup",
                    reference="initial_registration_grant",
                    created_at=now
                )
                session.add(initial_grant)

                await session.commit()
        except Exception as e:
            await session.rollback()
            print(f"[startup] Error seeding admin user: {e}")

    yield  # ── Application running ──────────────────────────────────────────

    # ── SHUTDOWN ─────────────────────────────────────────────────────────────
    # Graceful shutdown: dispose engine connection pool
    await engine.dispose()


app = FastAPI(
    title="FilmAI Studio Orchestrator",
    description="Core backend orchestrator API gateway managing scriptwriting, voice, and video synthesis.",
    version="1.0.0",
    lifespan=lifespan
)

# CORS configurations allowing Next.js frontends to query backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://localhost:3002",
        "http://127.0.0.1:3002",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(
    RateLimitMiddleware,
    max_requests=240,
    window_seconds=60
)

# ── Register all routers under /api/v1 ──────────────────────────────────────
app.include_router(prompt_library.router, prefix="/api/v1")
app.include_router(batch_translation.router, prefix="/api/v1")
app.include_router(storage.router, prefix="/api/v1")
app.include_router(assets.router, prefix="/api/v1")
app.include_router(global_search.router, prefix="/api/v1")
app.include_router(versions.router, prefix="/api/v1")
app.include_router(translation_jobs.router, prefix="/api/v1")
app.include_router(subtitle_translation.router, prefix="/api/v1")
app.include_router(dictionaries.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1")
app.include_router(projects.router, prefix="/api/v1")
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(ai_providers.router, prefix="/api/v1")
app.include_router(translation.router, prefix="/api/v1")
app.include_router(subtitles.router, prefix="/api/v1")
app.include_router(voice.router, prefix="/api/v1")
app.include_router(rendering.router, prefix="/api/v1")
app.include_router(enterprise.router, prefix="/api/v1")
app.include_router(health.router, prefix="/api/v1")
app.include_router(scripts.router, prefix="/api/v1")
app.include_router(scenes.router, prefix="/api/v1")
app.include_router(characters.router, prefix="/api/v1")
app.include_router(storyboards.router, prefix="/api/v1")
app.include_router(composer.router, prefix="/api/v1")
app.include_router(pipelines.router, prefix="/api/v1")
app.include_router(collaboration.router, prefix="/api/v1")
app.include_router(marketplace_plugins.router, prefix="/api/v1")
app.include_router(director.router, prefix="/api/v1")
app.include_router(workflow_builder.router, prefix="/api/v1")
app.include_router(render_farm.router, prefix="/api/v1")
app.include_router(model_hub.router, prefix="/api/v1")
app.include_router(asset_intelligence.router, prefix="/api/v1")
app.include_router(training_center.router, prefix="/api/v1")
app.include_router(analytics.router, prefix="/api/v1")
app.include_router(cloud_infra.router, prefix="/api/v1")
app.include_router(security.router, prefix="/api/v1")
app.include_router(marketplace.router, prefix="/api/v1")
app.include_router(orchestration.router, prefix="/api/v1")
app.include_router(monitoring.router, prefix="/api/v1")
app.include_router(workspace_audit_logs.router, prefix="/api/v1")


@app.get("/")
async def root():
    return {
        "status": "healthy",
        "service": "FilmAI Studio Orchestrator Gateway",
        "docs_url": "/docs"
    }


# Centralized global exception handler registration
register_studio_exception_handlers(app)
