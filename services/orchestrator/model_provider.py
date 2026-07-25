from typing import List, Dict, Optional

class ModelProviderGateway:
    def __init__(self, provider_keys: Dict[str, str], priority_list: List[str]):
        """
        Init with provider key mappings and fallback priority order list:
        e.g. provider_keys = {"gemini": "KEY_GEMINI", "openai": "KEY_OPENAI"}
             priority_list = ["gemini", "openai", "ollama"]
        """
        self.provider_keys = provider_keys
        self.priority_list = priority_list

    def run_prompt_with_fallback(self, prompt: str, system_instruction: Optional[str] = None) -> Dict:
        """
        Cycles through fallback options. Returns first successful output.
        """
        errors_logged = []
        for provider in self.priority_list:
            # Skip if provider requires API keys and none exists
            if provider in ["gemini", "openai", "claude"] and not self.provider_keys.get(provider):
                errors_logged.append(f"Provider {provider}: Credentials missing")
                continue
                
            try:
                # Simulate routing checks
                if provider == "gemini":
                    # Mock rate limit check simulation: assume prompts starting with 'LIMIT' fail
                    if prompt.startswith("LIMIT"):
                        raise RuntimeError("Rate limit exceeded (429)")
                    return {
                        "provider": "gemini",
                        "model": "gemini-1.5-pro",
                        "text": f"[Gemini synthesis response] Prompt: {prompt}"
                    }
                elif provider == "openai":
                    if "ERROR" in prompt:
                         raise RuntimeError("Internal server error (500)")
                    return {
                        "provider": "openai",
                        "model": "gpt-4o",
                        "text": f"[OpenAI synthesis response] Prompt: {prompt}"
                    }
                elif provider == "ollama":
                    return {
                        "provider": "ollama",
                        "model": "llama3.1",
                        "text": f"[Ollama local synthesis response] Prompt: {prompt}"
                    }
            except Exception as e:
                errors_logged.append(f"Provider {provider} failed: {str(e)}")
                
        # If all fail, throw error detailing traces
        raise RuntimeError(f"All model providers failed! Errors: {'; '.join(errors_logged)}")


class FakeTranslationProvider:
    """
    Fake AI Translation Provider reserved strictly for automated test suites & CI testing.
    Never activated in production mode.
    """
    def __init__(self, target_lang: str = "vi"):
        self.target_lang = target_lang

    def translate_batch(self, cues: List[Dict[str, str]]) -> List[Dict[str, str]]:
        translated = []
        for cue in cues:
            translated.append({
                "id": cue.get("id", ""),
                "sequence_num": cue.get("sequence_num", 1),
                "source_text": cue.get("source_text", cue.get("text", "")),
                "target_text": f"[Dịch tự động CI]: {cue.get('source_text', cue.get('text', ''))}",
                "status": "ai_proposed"
            })
        return translated
