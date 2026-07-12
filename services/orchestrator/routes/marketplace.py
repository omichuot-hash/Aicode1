"""
Enterprise Marketplace Hub Router — Sprint 29
Multi-category marketplace: plugins, AI models, prompts, workflows,
subtitle styles, characters, voices, assets, themes, community templates.
One-click install/update/uninstall, dependency resolver, publisher dashboard,
marketplace analytics, ratings & reviews.

Existing /marketplace/plugins router (marketplace_plugins.py) is NOT modified.
This router is additive at prefix=/marketplace/hub.
"""
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from services.orchestrator import models
from services.orchestrator.routes.auth import get_current_user
import uuid
from datetime import datetime, timezone

router = APIRouter(prefix="/marketplace/hub", tags=["Enterprise Marketplace"])

# ─── Helpers ──────────────────────────────────────────────────────────────────

def _now() -> str:
    return datetime.now(timezone.utc).isoformat()

CATEGORIES = [
    "plugin", "ai_model", "prompt", "workflow",
    "subtitle_style", "character", "voice", "asset",
    "theme", "community_template"
]

CATEGORY_META = {
    "plugin":             {"label": "Plugins",              "icon": "🔌", "description": "Extend FilmAI Studio with custom processing hooks"},
    "ai_model":           {"label": "AI Models",            "icon": "🤖", "description": "Pre-configured model packages for generation tasks"},
    "prompt":             {"label": "Prompt Templates",     "icon": "✍️", "description": "Curated prompt libraries for every creative task"},
    "workflow":           {"label": "Workflow Templates",   "icon": "⚡", "description": "Exportable DAG workflow blueprints"},
    "subtitle_style":     {"label": "Subtitle Styles",      "icon": "💬", "description": "ASS/SRT style presets for every genre"},
    "character":          {"label": "Character Presets",    "icon": "🎭", "description": "Ready-to-use character design packages"},
    "voice":              {"label": "Voice Packs",          "icon": "🎤", "description": "Curated voice profiles for TTS providers"},
    "asset":              {"label": "Asset Bundles",        "icon": "🖼️", "description": "Stock media, SFX, and design asset collections"},
    "theme":              {"label": "UI Themes",            "icon": "🎨", "description": "Custom editor themes and color palettes"},
    "community_template": {"label": "Community Templates",  "icon": "🌐", "description": "Multi-module templates contributed by the community"},
}

# ─── In-memory catalog ────────────────────────────────────────────────────────

catalog: Dict[str, Dict[str, Any]] = {
    # ── Plugins ──────────────────────────────────────────────────────────────
    "hub_pl_comfyui": {
        "id": "hub_pl_comfyui", "category": "plugin", "name": "ComfyUI Node Bridge",
        "publisher": "FilmAI Labs", "version": "1.0.0", "latest_version": "1.0.0",
        "description": "Connect any ComfyUI workflow node directly into FilmAI render pipeline.",
        "tags": ["comfyui", "nodes", "image", "render"],
        "price": 0.0, "license": "MIT",
        "installs": 3842, "rating": 4.7, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-05-01T00:00:00Z", "updated_at": "2026-06-15T00:00:00Z",
        "signature_verified": True, "featured": True,
    },
    "hub_pl_lora_trainer": {
        "id": "hub_pl_lora_trainer", "category": "plugin", "name": "LoRA Quick Trainer",
        "publisher": "FilmAI Labs", "version": "2.1.0", "latest_version": "2.1.0",
        "description": "One-click LoRA fine-tuning plugin with Kohya-SS backend integration.",
        "tags": ["lora", "training", "fine-tune"],
        "price": 0.0, "license": "Apache-2.0",
        "installs": 2910, "rating": 4.9, "reviews": [],
        "dependencies": ["hub_pl_comfyui"],
        "compatibility": ">=1.5.0",
        "published_at": "2026-05-10T00:00:00Z", "updated_at": "2026-07-01T00:00:00Z",
        "signature_verified": True, "featured": True,
    },
    # ── AI Models ────────────────────────────────────────────────────────────
    "hub_mdl_flux_schnell": {
        "id": "hub_mdl_flux_schnell", "category": "ai_model", "name": "Flux Schnell Pack",
        "publisher": "Black Forest Labs", "version": "1.0.0", "latest_version": "1.0.0",
        "description": "Flux Schnell 12B quantized model config for 4-step ultra-fast image generation.",
        "tags": ["flux", "image-gen", "fast", "local"],
        "price": 0.0, "license": "FLUX-1-schnell-non-commercial",
        "installs": 8421, "rating": 4.8, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-04-01T00:00:00Z", "updated_at": "2026-06-01T00:00:00Z",
        "signature_verified": True, "featured": True,
    },
    "hub_mdl_wan_21": {
        "id": "hub_mdl_wan_21", "category": "ai_model", "name": "WAN 2.1 Video Gen",
        "publisher": "Alibaba Research", "version": "2.1.0", "latest_version": "2.1.0",
        "description": "WAN 2.1 video generation model with 14B parameters — best open-source video gen.",
        "tags": ["wan", "video-gen", "14b", "local"],
        "price": 0.0, "license": "Apache-2.0",
        "installs": 5203, "rating": 4.6, "reviews": [],
        "dependencies": [], "compatibility": ">=1.2.0",
        "published_at": "2026-04-15T00:00:00Z", "updated_at": "2026-06-10T00:00:00Z",
        "signature_verified": True, "featured": False,
    },
    "hub_mdl_xtts_v2": {
        "id": "hub_mdl_xtts_v2", "category": "ai_model", "name": "XTTS v2 Voice Model",
        "publisher": "Coqui AI", "version": "2.0.3", "latest_version": "2.0.3",
        "description": "XTTS v2 multilingual voice cloning with 17-language support and zero-shot synthesis.",
        "tags": ["tts", "voice-cloning", "multilingual", "xtts"],
        "price": 0.0, "license": "Coqui Public Model License",
        "installs": 6710, "rating": 4.9, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-03-01T00:00:00Z", "updated_at": "2026-05-20T00:00:00Z",
        "signature_verified": True, "featured": True,
    },
    # ── Prompts ──────────────────────────────────────────────────────────────
    "hub_pmt_cinematic": {
        "id": "hub_pmt_cinematic", "category": "prompt", "name": "Cinematic Prompt Library",
        "publisher": "FilmAI Community", "version": "3.0.0", "latest_version": "3.1.0",
        "description": "500+ production-tested cinematic image and video prompts across 40+ genres.",
        "tags": ["cinematic", "prompts", "library", "image", "video"],
        "price": 0.0, "license": "CC-BY-4.0",
        "installs": 12453, "rating": 4.8, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-02-01T00:00:00Z", "updated_at": "2026-07-02T00:00:00Z",
        "signature_verified": True, "featured": True,
    },
    "hub_pmt_dialogue": {
        "id": "hub_pmt_dialogue", "category": "prompt", "name": "Screenplay Dialogue Pack",
        "publisher": "FilmAI Labs", "version": "1.2.0", "latest_version": "1.2.0",
        "description": "AI prompt templates for generating naturalistic film dialogue across genres.",
        "tags": ["screenplay", "dialogue", "writing"],
        "price": 0.0, "license": "MIT",
        "installs": 4821, "rating": 4.5, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-03-15T00:00:00Z", "updated_at": "2026-06-01T00:00:00Z",
        "signature_verified": True, "featured": False,
    },
    # ── Workflows ────────────────────────────────────────────────────────────
    "hub_wf_full_short": {
        "id": "hub_wf_full_short", "category": "workflow", "name": "Full Short Film Pipeline",
        "publisher": "FilmAI Labs", "version": "1.0.0", "latest_version": "1.0.0",
        "description": "Complete end-to-end workflow: Script → Storyboard → Voice → Render → Export.",
        "tags": ["workflow", "pipeline", "film", "end-to-end"],
        "price": 0.0, "license": "MIT",
        "installs": 7234, "rating": 4.9, "reviews": [],
        "dependencies": ["hub_pl_comfyui", "hub_mdl_wan_21"],
        "compatibility": ">=1.5.0",
        "published_at": "2026-05-01T00:00:00Z", "updated_at": "2026-07-01T00:00:00Z",
        "signature_verified": True, "featured": True,
    },
    "hub_wf_subtitle_auto": {
        "id": "hub_wf_subtitle_auto", "category": "workflow", "name": "Auto-Subtitle Workflow",
        "publisher": "FilmAI Community", "version": "2.0.0", "latest_version": "2.0.0",
        "description": "Automated multi-language subtitle generation, QC and export workflow.",
        "tags": ["subtitle", "auto", "workflow", "multilingual"],
        "price": 0.0, "license": "CC-BY-4.0",
        "installs": 5812, "rating": 4.7, "reviews": [],
        "dependencies": [], "compatibility": ">=1.2.0",
        "published_at": "2026-04-10T00:00:00Z", "updated_at": "2026-06-20T00:00:00Z",
        "signature_verified": True, "featured": False,
    },
    # ── Subtitle Styles ──────────────────────────────────────────────────────
    "hub_ss_netflix": {
        "id": "hub_ss_netflix", "category": "subtitle_style", "name": "Netflix Style Pack",
        "publisher": "FilmAI Labs", "version": "1.0.0", "latest_version": "1.0.0",
        "description": "Official Netflix-compliant subtitle style with timed display rules.",
        "tags": ["netflix", "subtitle", "style", "compliance"],
        "price": 0.0, "license": "MIT",
        "installs": 9341, "rating": 4.9, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-03-01T00:00:00Z", "updated_at": "2026-06-01T00:00:00Z",
        "signature_verified": True, "featured": True,
    },
    "hub_ss_anime": {
        "id": "hub_ss_anime", "category": "subtitle_style", "name": "Anime Fansub Style",
        "publisher": "FilmAI Community", "version": "1.3.0", "latest_version": "1.3.0",
        "description": "Classic anime fansub styling with karaoke effects and typesetting presets.",
        "tags": ["anime", "fansub", "karaoke", "typesetting"],
        "price": 0.0, "license": "CC-BY-4.0",
        "installs": 6234, "rating": 4.7, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-04-01T00:00:00Z", "updated_at": "2026-05-15T00:00:00Z",
        "signature_verified": True, "featured": False,
    },
    # ── Characters ───────────────────────────────────────────────────────────
    "hub_ch_noir_detective": {
        "id": "hub_ch_noir_detective", "category": "character", "name": "Film Noir Detective Pack",
        "publisher": "FilmAI Labs", "version": "1.0.0", "latest_version": "1.0.0",
        "description": "Pre-built film noir character set: detective, femme fatale, corrupt cop.",
        "tags": ["noir", "detective", "character", "1940s"],
        "price": 0.0, "license": "MIT",
        "installs": 3421, "rating": 4.6, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-05-15T00:00:00Z", "updated_at": "2026-06-20T00:00:00Z",
        "signature_verified": True, "featured": False,
    },
    "hub_ch_scifi": {
        "id": "hub_ch_scifi", "category": "character", "name": "Sci-Fi Character Pack",
        "publisher": "FilmAI Community", "version": "2.0.0", "latest_version": "2.0.0",
        "description": "10 sci-fi archetypes: space captain, AI android, alien diplomat, rebel pilot.",
        "tags": ["scifi", "character", "space", "future"],
        "price": 0.0, "license": "CC-BY-4.0",
        "installs": 4912, "rating": 4.8, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-04-20T00:00:00Z", "updated_at": "2026-06-15T00:00:00Z",
        "signature_verified": True, "featured": False,
    },
    # ── Voices ───────────────────────────────────────────────────────────────
    "hub_vp_narrator_pack": {
        "id": "hub_vp_narrator_pack", "category": "voice", "name": "Documentary Narrator Pack",
        "publisher": "FilmAI Labs", "version": "1.5.0", "latest_version": "1.5.0",
        "description": "8 premium documentary narrator voice profiles for ElevenLabs and XTTS.",
        "tags": ["narrator", "documentary", "elevenlabs", "voice"],
        "price": 0.0, "license": "MIT",
        "installs": 5634, "rating": 4.8, "reviews": [],
        "dependencies": ["hub_mdl_xtts_v2"], "compatibility": ">=1.0.0",
        "published_at": "2026-04-01T00:00:00Z", "updated_at": "2026-06-10T00:00:00Z",
        "signature_verified": True, "featured": True,
    },
    "hub_vp_anime_voices": {
        "id": "hub_vp_anime_voices", "category": "voice", "name": "Anime Voice Pack",
        "publisher": "FilmAI Community", "version": "1.1.0", "latest_version": "1.1.0",
        "description": "12 anime-style voice profiles across hero, villain, and support archetypes.",
        "tags": ["anime", "voice", "character", "xtts"],
        "price": 0.0, "license": "CC-BY-4.0",
        "installs": 4102, "rating": 4.6, "reviews": [],
        "dependencies": ["hub_mdl_xtts_v2"], "compatibility": ">=1.0.0",
        "published_at": "2026-05-01T00:00:00Z", "updated_at": "2026-06-01T00:00:00Z",
        "signature_verified": True, "featured": False,
    },
    # ── Assets ───────────────────────────────────────────────────────────────
    "hub_ast_sfx_cinematic": {
        "id": "hub_ast_sfx_cinematic", "category": "asset", "name": "Cinematic SFX Bundle",
        "publisher": "FilmAI Labs", "version": "2.0.0", "latest_version": "2.0.0",
        "description": "500+ royalty-free cinematic sound effects: impacts, ambience, transitions.",
        "tags": ["sfx", "sound", "cinematic", "audio"],
        "price": 0.0, "license": "CC0",
        "installs": 11234, "rating": 4.9, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-03-01T00:00:00Z", "updated_at": "2026-07-01T00:00:00Z",
        "signature_verified": True, "featured": True,
    },
    "hub_ast_bg_collection": {
        "id": "hub_ast_bg_collection", "category": "asset", "name": "Cinematic Background Pack",
        "publisher": "FilmAI Community", "version": "1.0.0", "latest_version": "1.0.0",
        "description": "200 AI-generated cinematic background images across 10 genre styles.",
        "tags": ["backgrounds", "image", "cinematic", "assets"],
        "price": 0.0, "license": "CC-BY-4.0",
        "installs": 7823, "rating": 4.7, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-04-01T00:00:00Z", "updated_at": "2026-06-15T00:00:00Z",
        "signature_verified": True, "featured": False,
    },
    # ── Themes ───────────────────────────────────────────────────────────────
    "hub_thm_midnight": {
        "id": "hub_thm_midnight", "category": "theme", "name": "Midnight Dark Theme",
        "publisher": "FilmAI Labs", "version": "1.0.0", "latest_version": "1.0.0",
        "description": "Deep OLED-optimized dark theme with indigo accents.",
        "tags": ["theme", "dark", "oled", "indigo"],
        "price": 0.0, "license": "MIT",
        "installs": 8231, "rating": 4.8, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-02-01T00:00:00Z", "updated_at": "2026-05-01T00:00:00Z",
        "signature_verified": True, "featured": True,
    },
    "hub_thm_cinema": {
        "id": "hub_thm_cinema", "category": "theme", "name": "Cinema Red Theme",
        "publisher": "FilmAI Community", "version": "1.0.0", "latest_version": "1.0.0",
        "description": "Premium cinema red with film-grain texture and warm amber accents.",
        "tags": ["theme", "cinema", "red", "warm"],
        "price": 0.0, "license": "CC-BY-4.0",
        "installs": 5123, "rating": 4.6, "reviews": [],
        "dependencies": [], "compatibility": ">=1.0.0",
        "published_at": "2026-03-01T00:00:00Z", "updated_at": "2026-05-15T00:00:00Z",
        "signature_verified": True, "featured": False,
    },
    # ── Community Templates ──────────────────────────────────────────────────
    "hub_ct_youtube_shorts": {
        "id": "hub_ct_youtube_shorts", "category": "community_template", "name": "YouTube Shorts Factory",
        "publisher": "FilmAI Community", "version": "1.2.0", "latest_version": "1.2.0",
        "description": "Complete 9:16 vertical video template: script, voiceover, captions, branding.",
        "tags": ["youtube", "shorts", "vertical", "template", "community"],
        "price": 0.0, "license": "CC-BY-4.0",
        "installs": 14823, "rating": 4.9, "reviews": [],
        "dependencies": ["hub_wf_subtitle_auto", "hub_mdl_xtts_v2"],
        "compatibility": ">=1.2.0",
        "published_at": "2026-05-01T00:00:00Z", "updated_at": "2026-07-01T00:00:00Z",
        "signature_verified": True, "featured": True,
    },
    "hub_ct_documentary": {
        "id": "hub_ct_documentary", "category": "community_template", "name": "Documentary Starter Kit",
        "publisher": "FilmAI Community", "version": "1.0.0", "latest_version": "1.0.0",
        "description": "Full documentary production template with narration, B-roll, and subtitles.",
        "tags": ["documentary", "template", "narration", "community"],
        "price": 0.0, "license": "CC-BY-4.0",
        "installs": 8923, "rating": 4.8, "reviews": [],
        "dependencies": ["hub_vp_narrator_pack", "hub_ss_netflix"],
        "compatibility": ">=1.5.0",
        "published_at": "2026-06-01T00:00:00Z", "updated_at": "2026-07-03T00:00:00Z",
        "signature_verified": True, "featured": True,
    },
}

# ─── Installed items registry ─────────────────────────────────────────────────
installed_items: Dict[str, Dict[str, Any]] = {}

# ─── Publisher items ──────────────────────────────────────────────────────────
publisher_items: Dict[str, List[str]] = {}  # email -> list of item IDs

# ─── Schemas ─────────────────────────────────────────────────────────────────

class InstallPayload(BaseModel):
    item_id: str
    version: Optional[str] = None
    resolve_dependencies: bool = True

class UninstallPayload(BaseModel):
    item_id: str

class UpdatePayload(BaseModel):
    item_id: str
    target_version: Optional[str] = None  # None = latest

class DependencyResolvePayload(BaseModel):
    item_id: str

class ReviewPayload(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    comment: Optional[str] = Field(None, max_length=1000)

class PublishPayload(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    category: str
    description: str = Field(..., min_length=1, max_length=1000)
    version: str = Field("1.0.0")
    tags: List[str] = Field(default_factory=list)
    dependencies: List[str] = Field(default_factory=list)
    license: str = Field("MIT")
    compatibility: str = Field(">=1.0.0")

# ─── Catalog Endpoints ────────────────────────────────────────────────────────

@router.get("/catalog")
async def browse_catalog(
    category: Optional[str] = None,
    search: Optional[str] = None,
    sort: str = "installs",  # installs | rating | updated | name
    featured_only: bool = False,
    limit: int = 50,
    current_user: models.User = Depends(get_current_user)
):
    """Full cross-category catalog with search, filter, and sort."""
    results = list(catalog.values())
    if category and category in CATEGORIES:
        results = [r for r in results if r["category"] == category]
    if search:
        q = search.lower()
        results = [r for r in results if
                   q in r["name"].lower() or
                   q in r["description"].lower() or
                   any(q in t for t in r["tags"])]
    if featured_only:
        results = [r for r in results if r.get("featured")]
    # Sort
    sort_key = {"installs": lambda x: x["installs"], "rating": lambda x: x["rating"],
                "updated": lambda x: x["updated_at"], "name": lambda x: x["name"]}
    results.sort(key=sort_key.get(sort, lambda x: x["installs"]), reverse=(sort != "name"))
    # Annotate with install status
    for r in results:
        r = dict(r)
        r["installed"] = r["id"] in installed_items
        r["update_available"] = (
            r["id"] in installed_items and
            installed_items[r["id"]].get("version") != r["latest_version"]
        )
    return {"items": results[:limit], "total": len(results), "category_filter": category, "search": search}

@router.get("/catalog/{item_id}")
async def get_catalog_item(
    item_id: str,
    current_user: models.User = Depends(get_current_user)
):
    """Get full detail for a single catalog item including reviews and version history."""
    item = catalog.get(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found in marketplace catalog")
    result = dict(item)
    result["installed"] = item_id in installed_items
    result["installed_version"] = installed_items.get(item_id, {}).get("version")
    result["update_available"] = (
        item_id in installed_items and
        installed_items[item_id].get("version") != item["latest_version"]
    )
    result["version_history"] = [
        {"version": item["latest_version"], "released": item["updated_at"], "notes": "Latest release"},
        {"version": item["version"], "released": item["published_at"], "notes": "Initial release"},
    ]
    return result

@router.get("/categories")
async def list_categories(current_user: models.User = Depends(get_current_user)):
    """List all marketplace categories with item counts and metadata."""
    result = []
    for cat in CATEGORIES:
        count = sum(1 for item in catalog.values() if item["category"] == cat)
        installed_count = sum(1 for iid, _ in installed_items.items()
                              if catalog.get(iid, {}).get("category") == cat)
        result.append({
            "id": cat,
            **CATEGORY_META[cat],
            "item_count": count,
            "installed_count": installed_count,
        })
    return {"categories": result, "total_items": len(catalog)}

@router.get("/featured")
async def get_featured_items(current_user: models.User = Depends(get_current_user)):
    """Return featured and trending marketplace items."""
    featured = [item for item in catalog.values() if item.get("featured")]
    trending = sorted(catalog.values(), key=lambda x: x["installs"], reverse=True)[:6]
    new_arrivals = sorted(catalog.values(), key=lambda x: x["published_at"], reverse=True)[:6]
    top_rated = sorted(catalog.values(), key=lambda x: x["rating"], reverse=True)[:6]
    return {
        "featured": featured,
        "trending": trending,
        "new_arrivals": new_arrivals,
        "top_rated": top_rated,
    }

# ─── Install / Update / Uninstall ─────────────────────────────────────────────

@router.post("/install", status_code=status.HTTP_201_CREATED)
async def install_item(
    payload: InstallPayload,
    current_user: models.User = Depends(get_current_user)
):
    """One-click install a catalog item. Resolves and installs dependencies if requested."""
    item = catalog.get(payload.item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found in marketplace")

    installed_list = [payload.item_id]
    dep_results = []

    if payload.resolve_dependencies and item.get("dependencies"):
        for dep_id in item["dependencies"]:
            dep = catalog.get(dep_id)
            if not dep:
                continue
            if dep_id not in installed_items:
                installed_items[dep_id] = {
                    "id": dep_id, "name": dep["name"], "category": dep["category"],
                    "version": dep["latest_version"], "installed_at": _now(),
                    "installed_by": current_user.email
                }
                installed_list.append(dep_id)
                dep_results.append({"id": dep_id, "name": dep["name"], "status": "installed"})

    target_ver = payload.version or item["latest_version"]
    installed_items[payload.item_id] = {
        "id": payload.item_id, "name": item["name"], "category": item["category"],
        "version": target_ver, "installed_at": _now(),
        "installed_by": current_user.email
    }
    # Bump install count
    catalog[payload.item_id]["installs"] += 1

    return {
        "status": "installed",
        "item_id": payload.item_id,
        "name": item["name"],
        "version": target_ver,
        "dependencies_installed": dep_results,
        "total_installed": len(installed_list),
    }

@router.post("/uninstall")
async def uninstall_item(
    payload: UninstallPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Uninstall a marketplace item."""
    if payload.item_id not in installed_items:
        raise HTTPException(status_code=404, detail="Item is not installed")
    removed = installed_items.pop(payload.item_id)
    return {"status": "uninstalled", "item_id": payload.item_id, "name": removed["name"]}

@router.post("/update")
async def update_item(
    payload: UpdatePayload,
    current_user: models.User = Depends(get_current_user)
):
    """Update an installed item to target version (defaults to latest)."""
    if payload.item_id not in installed_items:
        raise HTTPException(status_code=404, detail="Item is not installed")
    item = catalog.get(payload.item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found in catalog")
    target = payload.target_version or item["latest_version"]
    installed_items[payload.item_id]["version"] = target
    installed_items[payload.item_id]["updated_at"] = _now()
    return {
        "status": "updated",
        "item_id": payload.item_id,
        "name": item["name"],
        "previous_version": item["version"],
        "new_version": target,
    }

@router.get("/installed")
async def list_installed(current_user: models.User = Depends(get_current_user)):
    """List all installed marketplace items with update availability."""
    result = []
    for item_id, install_info in installed_items.items():
        cat_item = catalog.get(item_id, {})
        result.append({
            **install_info,
            "latest_version": cat_item.get("latest_version", install_info["version"]),
            "update_available": install_info["version"] != cat_item.get("latest_version", install_info["version"]),
            "category_label": CATEGORY_META.get(install_info.get("category", ""), {}).get("label", "Unknown"),
        })
    return {"installed": result, "count": len(result)}

@router.get("/check-updates")
async def check_updates(current_user: models.User = Depends(get_current_user)):
    """Check which installed items have updates available."""
    updates = []
    for item_id, install_info in installed_items.items():
        cat_item = catalog.get(item_id)
        if cat_item and install_info["version"] != cat_item["latest_version"]:
            updates.append({
                "item_id": item_id,
                "name": cat_item["name"],
                "installed_version": install_info["version"],
                "latest_version": cat_item["latest_version"],
                "category": cat_item["category"],
            })
    return {"updates_available": updates, "count": len(updates)}

@router.post("/dependencies/resolve")
async def resolve_dependencies(
    payload: DependencyResolvePayload,
    current_user: models.User = Depends(get_current_user)
):
    """Resolve full dependency tree for a marketplace item (recursive)."""
    item = catalog.get(payload.item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found in catalog")

    def _resolve(item_id: str, depth: int = 0, visited: set = None) -> List[Dict]:
        if visited is None:
            visited = set()
        if item_id in visited or depth > 5:
            return []
        visited.add(item_id)
        dep_item = catalog.get(item_id)
        if not dep_item:
            return [{"id": item_id, "name": "Unknown", "status": "missing", "depth": depth}]
        result = [{
            "id": item_id,
            "name": dep_item["name"],
            "version": dep_item["latest_version"],
            "category": dep_item["category"],
            "installed": item_id in installed_items,
            "depth": depth,
        }]
        for child_dep in dep_item.get("dependencies", []):
            result.extend(_resolve(child_dep, depth + 1, visited))
        return result

    tree = _resolve(payload.item_id)
    missing = [d for d in tree if not d.get("installed") and d["id"] != payload.item_id]
    return {
        "item_id": payload.item_id,
        "dependency_tree": tree,
        "missing_dependencies": missing,
        "needs_install": len(missing),
    }

# ─── Ratings & Reviews ────────────────────────────────────────────────────────

@router.post("/{item_id}/review")
async def submit_review(
    item_id: str,
    payload: ReviewPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Submit a rating and review for a marketplace item."""
    item = catalog.get(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found in catalog")
    new_review = {
        "id": f"rev_{uuid.uuid4().hex[:8]}",
        "user": current_user.email,
        "rating": payload.rating,
        "comment": payload.comment,
        "submitted_at": _now()
    }
    catalog[item_id]["reviews"].append(new_review)
    # Recalculate average rating
    all_ratings = [r["rating"] for r in catalog[item_id]["reviews"]]
    catalog[item_id]["rating"] = round(sum(all_ratings) / len(all_ratings), 2)
    return {
        "status": "submitted",
        "new_rating": catalog[item_id]["rating"],
        "review_count": len(catalog[item_id]["reviews"]),
    }

@router.get("/{item_id}/reviews")
async def get_reviews(
    item_id: str,
    current_user: models.User = Depends(get_current_user)
):
    """Get all reviews for a marketplace item."""
    item = catalog.get(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found in catalog")
    return {
        "item_id": item_id,
        "name": item["name"],
        "rating": item["rating"],
        "reviews": item["reviews"],
        "review_count": len(item["reviews"]),
    }

# ─── Publisher Dashboard ──────────────────────────────────────────────────────

@router.post("/publish", status_code=status.HTTP_201_CREATED)
async def publish_item(
    payload: PublishPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Publish a new item to the marketplace."""
    if payload.category not in CATEGORIES:
        raise HTTPException(status_code=400, detail=f"Invalid category. Must be one of: {CATEGORIES}")
    item_id = f"pub_{uuid.uuid4().hex[:10]}"
    new_item = {
        "id": item_id,
        "category": payload.category,
        "name": payload.name,
        "publisher": current_user.email,
        "version": payload.version,
        "latest_version": payload.version,
        "description": payload.description,
        "tags": payload.tags,
        "price": 0.0,
        "license": payload.license,
        "installs": 0,
        "rating": 0.0,
        "reviews": [],
        "dependencies": payload.dependencies,
        "compatibility": payload.compatibility,
        "published_at": _now(),
        "updated_at": _now(),
        "signature_verified": False,
        "featured": False,
    }
    catalog[item_id] = new_item
    if current_user.email not in publisher_items:
        publisher_items[current_user.email] = []
    publisher_items[current_user.email].append(item_id)
    return {"status": "published", "item_id": item_id, "item": new_item}

@router.get("/publisher/my-items")
async def get_publisher_items(current_user: models.User = Depends(get_current_user)):
    """List items published by the current user."""
    my_ids = publisher_items.get(current_user.email, [])
    items = [catalog[i] for i in my_ids if i in catalog]
    return {"items": items, "count": len(items)}

@router.get("/publisher/stats")
async def get_publisher_stats(current_user: models.User = Depends(get_current_user)):
    """Publisher analytics: total installs, average rating, revenue."""
    my_ids = publisher_items.get(current_user.email, [])
    my_items = [catalog[i] for i in my_ids if i in catalog]
    total_installs = sum(i["installs"] for i in my_items)
    ratings = [i["rating"] for i in my_items if i["rating"] > 0]
    avg_rating = round(sum(ratings) / len(ratings), 2) if ratings else 0.0
    total_reviews = sum(len(i["reviews"]) for i in my_items)
    return {
        "publisher": current_user.email,
        "published_items": len(my_items),
        "total_installs": total_installs,
        "average_rating": avg_rating,
        "total_reviews": total_reviews,
        "estimated_revenue": 0.0,  # All items are free in this sprint
        "items_by_category": {
            cat: sum(1 for i in my_items if i["category"] == cat)
            for cat in CATEGORIES if any(i["category"] == cat for i in my_items)
        },
    }

# ─── Marketplace Analytics ────────────────────────────────────────────────────

@router.get("/analytics/overview")
async def marketplace_analytics_overview(current_user: models.User = Depends(get_current_user)):
    """Aggregated marketplace analytics: top items, category breakdown, totals."""
    total_installs = sum(i["installs"] for i in catalog.values())
    total_items = len(catalog)
    total_publishers = len(publisher_items) + 2  # +2 for seed publishers
    total_installed = len(installed_items)

    top_downloaded = sorted(catalog.values(), key=lambda x: x["installs"], reverse=True)[:5]
    top_rated = sorted(catalog.values(), key=lambda x: x["rating"], reverse=True)[:5]

    category_breakdown = []
    for cat in CATEGORIES:
        cat_items = [i for i in catalog.values() if i["category"] == cat]
        category_breakdown.append({
            "category": cat,
            "label": CATEGORY_META[cat]["label"],
            "icon": CATEGORY_META[cat]["icon"],
            "item_count": len(cat_items),
            "total_installs": sum(i["installs"] for i in cat_items),
            "avg_rating": round(
                sum(i["rating"] for i in cat_items if i["rating"] > 0) / max(len(cat_items), 1), 2
            ),
        })

    return {
        "summary": {
            "total_items": total_items,
            "total_installs": total_installs,
            "total_publishers": total_publishers,
            "total_installed_by_workspace": total_installed,
            "avg_catalog_rating": round(
                sum(i["rating"] for i in catalog.values()) / max(len(catalog), 1), 2
            ),
        },
        "top_downloaded": [{"id": i["id"], "name": i["name"], "installs": i["installs"], "category": i["category"]} for i in top_downloaded],
        "top_rated": [{"id": i["id"], "name": i["name"], "rating": i["rating"], "category": i["category"]} for i in top_rated],
        "category_breakdown": category_breakdown,
    }

@router.get("/analytics/trends")
async def marketplace_analytics_trends(current_user: models.User = Depends(get_current_user)):
    """Install trend time-series data (simulated weekly data for past 8 weeks)."""
    import random
    random.seed(42)
    weeks = []
    base = 1200
    for w in range(8, 0, -1):
        weeks.append({
            "week": f"W-{w}",
            "new_installs": base + random.randint(-200, 400),
            "new_publishers": random.randint(0, 3),
            "new_items": random.randint(0, 5),
        })
        base += random.randint(50, 150)
    return {
        "period": "8 weeks",
        "data": weeks,
        "fastest_growing_category": "community_template",
        "most_active_day": "Tuesday",
    }
