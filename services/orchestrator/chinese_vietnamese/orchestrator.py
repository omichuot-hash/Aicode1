import re
import uuid
import time
import asyncio
from typing import Dict, Any, List, Tuple, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from services.orchestrator import models
from .pipeline import ChineseVietnamesePipeline
from .tm_engine import TranslationMemoryEngine
from services.orchestrator.model_provider import ModelProviderGateway
from services.orchestrator.infrastructure.ai_provider_center import TextGenerationAdapter

# ─────────────────────────────────────────────────────────────────
# 1. PROMPT PROFILES BUILDER
# ─────────────────────────────────────────────────────────────────

class PromptBuilder:
    """Manages stylistic prompt templates for different Chinese media genres."""
    PROFILES = {
        "donghua": (
            "Translate the Chinese animation/donghua subtitles into natural Vietnamese. "
            "Keep the phrasing lively, poetic, and suitable for rapid dialogue read times. "
            "Do not translate or alter bracketed placeholders like [NAME_N] or [PLACE_N]."
        ),
        "novel": (
            "Translate the Chinese novel subtitles into descriptive and literary Vietnamese prose. "
            "Use formal Sino-Vietnamese terminology (Hán Việt) where appropriate to maintain "
            "the dramatic weight of the story. Do not alter bracketed placeholders."
        ),
        "movie": (
            "Translate the Chinese movie dialogue into natural, colloquial Vietnamese. "
            "Prioritize character personality, emotional flow, and synchronization. "
            "Do not alter bracketed placeholders."
        ),
        "cultivation": (
            "Translate the Chinese Xianxia/Xuanhuan cultivation subtitles into Vietnamese. "
            "Strictly respect traditional Sino-Vietnamese cultivation terms, techniques, "
            "realms, and sects. Keep bracketed placeholders intact."
        ),
        "historical": (
            "Translate the Chinese historical drama subtitles into highly respectful Vietnamese. "
            "Use appropriate royal honorifics (Bệ Hạ, Thần Thiếp, Nương Nương) and formal "
            "palace xưng hô. Do not alter bracketed placeholders."
        )
    }

    def build(self, profile: str, text: str) -> str:
        instructions = self.PROFILES.get(profile.lower(), self.PROFILES["donghua"])
        return f"{instructions}\n\nSource Chinese text:\n{text}"


# ─────────────────────────────────────────────────────────────────
# 2. OUTPUT VALIDATOR
# ─────────────────────────────────────────────────────────────────

class OutputValidator:
    """Validates translation outputs for format, remaining Chinese, duplicates and placeholders."""
    
    @staticmethod
    def validate(original: str, translated: str, protection_map: Dict[str, str]) -> List[str]:
        warnings = []
        if not translated:
            warnings.append("Empty translation returned.")
            return warnings

        # A. Chinese remaining
        if re.search(r"[\u4e00-\u9fff]", translated):
            warnings.append("Output contains remaining untranslated Chinese characters.")

        # B. Broken placeholders (e.g. missing brackets or mismatched names)
        for placeholder in protection_map.keys():
            # If the placeholder is completely missing and wasn't repaired
            inner_name = placeholder.strip("[]")
            if inner_name not in translated and placeholder not in translated:
                # Check if it was replaced by its vietnamese value. If it was, that's fine.
                # If neither the value nor the placeholder exists, it might have been lost.
                val = protection_map[placeholder]
                if val not in translated:
                    warnings.append(f"Mismatched or missing placeholder token: '{placeholder}' was lost.")

        # C. Repeated words (basic duplication check)
        words = translated.split()
        for i in range(len(words) - 1):
            if words[i] == words[i+1] and len(words[i]) > 1:
                # Prevent warnings for double pronouns if grammatically valid,
                # but warn for general duplication.
                warnings.append(f"Detected repeated word: '{words[i]} {words[i+1]}'.")
                break

        # D. Long sentences (greater than 80 chars per line is generally bad for sub read rate)
        if len(translated) > 80:
            warnings.append("Translation sentence exceeds optimal read length (80 characters).")

        # E. Missing punctuation
        # If original ends in punctuation (? ! 。) but translated doesn't end with proper Vietnamese punctuation
        if re.search(r"[？！。；]", original) and not re.search(r"[?!.;...]$", translated):
            warnings.append("Missing terminal punctuation mark compared to source.")

        return warnings


# ─────────────────────────────────────────────────────────────────
# 3. COST CALCULATOR
# ─────────────────────────────────────────────────────────────────

class CostCalculator:
    """Calculates approximate translation costs based on character/token usage."""
    
    @staticmethod
    def calculate_cost(text: str, provider: str) -> float:
        # Approximate 1 token = 1.3 Chinese characters for simplistic billing
        char_count = len(text)
        token_estimate = int(char_count * 1.3)
        
        # Simple pricing rate: $1.50 per 1 million tokens for Gemini, $2.50 for others
        rate_per_token = 0.0000025
        if provider.lower() == "gemini":
            rate_per_token = 0.0000015
            
        cost = round(token_estimate * rate_per_token, 6)
        return cost


# ─────────────────────────────────────────────────────────────────
# 4. TRANSLATION ORCHESTRATOR
# ─────────────────────────────────────────────────────────────────

class TranslationOrchestrator:
    """
    Manages end-to-end Translation flow, running TM, placeholder pipeline,
    provider generation with dynamic retries, fallback switching, and validator.
    """
    def __init__(self, db: AsyncSession):
        self.db = db
        self.pipeline = ChineseVietnamesePipeline()
        self.tm = TranslationMemoryEngine()
        self.prompt_builder = PromptBuilder()

    async def translate_cue(
        self,
        text: str,
        workspace_id: uuid.UUID,
        provider: str = "gemini",
        model: Optional[str] = None,
        prompt_profile: str = "donghua",
        custom_glossary: Dict[str, Tuple[str, int]] = None
    ) -> Dict[str, Any]:
        """
        Translates a single subtitle line with TM bypass, preprocessing,
        provider retry/fallback, and post-restoration validator.
        """
        # 1. Check Translation Memory (TM) first (Threshold = 0.85)
        tm_translation, confidence = await self.tm.find_match(
            source_text=text,
            workspace_id=workspace_id,
            db=self.db,
            threshold=0.85
        )
        if tm_translation:
            return {
                "final_text": tm_translation,
                "provider_used": "translation_memory",
                "is_fallback": False,
                "warnings": ["Retrieved translation from Memory Store."],
                "tm_confidence": confidence,
                "provider_switches": []
            }

        # 2. Pipeline Preprocessing (Protect Placeholders)
        protected_text, protection_map, _entity_types = self.pipeline.protect(
            text=text,
            custom_glossary=custom_glossary
        )

        if not protected_text:
            return {
                "final_text": "",
                "provider_used": provider,
                "is_fallback": False,
                "warnings": [],
                "tm_confidence": 0.0,
                "provider_switches": []
            }

        # 3. Stylize Prompt
        prompt = self.prompt_builder.build(prompt_profile, protected_text)

        # 4. Provider Routing with Fallback logic
        # Sequence: Gemini -> OpenRouter -> OpenAI -> DeepSeek
        provider_sequence = ["gemini", "openrouter", "openai", "deepseek"]
        
        # Shift starting provider to the requested one
        if provider.lower() in provider_sequence:
            idx = provider_sequence.index(provider.lower())
            provider_sequence = provider_sequence[idx:] + provider_sequence[:idx]

        provider_switches = []
        translated_text = ""
        provider_used = provider

        for active_provider in provider_sequence:
            provider_used = active_provider
            
            # Fetch active keys for this provider from database
            api_key = f"MOCK_{active_provider.upper()}_KEY"
            try:
                res_prov = await self.db.execute(
                    select(models.AIProvider)
                    .where(
                        models.AIProvider.workspace_id == workspace_id,
                        models.AIProvider.provider_name.ilike(active_provider)
                    )
                )
                db_provider = res_prov.scalars().first()
                if db_provider:
                    from services.orchestrator.auth_utils import decrypt_key
                    try:
                        api_key = decrypt_key(db_provider.api_key_encrypted)
                    except Exception:
                        api_key = db_provider.api_key_encrypted
            except Exception:
                pass
            
            # Try translation with Retry policy inside TextGenerationAdapter
            # We wrap it in a try-except block to trigger Fallback on error
            attempts = 3
            success = False
            
            for attempt in range(1, attempts + 1):
                try:
                    # Setup Model Provider Gateway for active provider
                    gateway = ModelProviderGateway({active_provider: api_key}, [active_provider])
                    adapter = TextGenerationAdapter(gateway)
                    
                    # Simulating network delay/processing
                    await asyncio.sleep(0.01)
                    res = adapter.generate(prompt)
                    
                    translated_text = res["text"]
                    if translated_text:
                        success = True
                        break
                except Exception as e:
                    # Retry on rate limit, network timeout
                    await asyncio.sleep(0.01)
                    
            if success:
                break
            else:
                provider_switches.append(f"Switching from {active_provider} due to failure.")

        # 5. Restore Placeholders
        final_text, restore_warnings = self.pipeline.restore(
            translated_text=translated_text,
            protection_map=protection_map
        )

        # 6. Quality Validation checks
        quality_warnings = OutputValidator.validate(text, final_text, protection_map)
        all_warnings = restore_warnings + quality_warnings

        # 7. Write successful translation back to Translation Memory (TM)
        if final_text and not quality_warnings:
            # Run background store
            await self.tm.add_entry(
                source_text=text,
                target_text=final_text,
                workspace_id=workspace_id,
                db=self.db
            )

        return {
            "final_text": final_text,
            "provider_used": provider_used,
            "is_fallback": len(provider_switches) > 0,
            "warnings": all_warnings,
            "tm_confidence": 0.0,
            "provider_switches": provider_switches
        }
