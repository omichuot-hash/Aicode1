from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from services.orchestrator.routes import auth, projects, dashboard, ai_providers, translation, subtitles, voice, rendering, enterprise, health
from services.orchestrator.infrastructure.error_handler import register_studio_exception_handlers

app = FastAPI(
    title="FilmAI Studio Orchestrator",
    description="Core backend orchestrator API gateway managing scriptwriting, voice, and video synthesis.",
    version="1.0.0"
)

# CORS configurations allowing Next.js frontends to query backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict this to specific dashboard client domains
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register route segments under prefix API v1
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

@app.get("/")
async def root():
    return {
        "status": "healthy",
        "service": "FilmAI Studio Orchestrator Gateway",
        "docs_url": "/docs"
    }

# Centralized global exception handler registration
register_studio_exception_handlers(app)
