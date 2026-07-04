import time
from typing import Dict, Any, List, Optional
from services.orchestrator.model_provider import ModelProviderGateway
from services.orchestrator.infrastructure.logging_engine import studio_logger
from services.orchestrator.infrastructure.error_handler import StudioException

class BaseAIAdapter:
    """
    Abstract Interface for third-party model providers.
    """
    def generate(self, prompt: str, **kwargs) -> Dict[str, Any]:
        raise NotImplementedError()

class TextGenerationAdapter(BaseAIAdapter):
    """
    Slightly decoupled adapter exposing structured text completions.
    """
    def __init__(self, gateway: ModelProviderGateway):
        self.gateway = gateway

    def generate(self, prompt: str, **kwargs) -> Dict[str, Any]:
        start_time = time.time()
        try:
            res = self.gateway.run_prompt_with_fallback(prompt)
            latency_ms = int((time.time() - start_time) * 1000)
            
            studio_logger.info(
                "AI Text generation completion successful",
                extra={"extra_attrs": {"provider": res["provider"], "latency_ms": latency_ms}}
            )
            return {
                "status": "success",
                "text": res["text"],
                "provider": res["provider"],
                "model": res["model"],
                "latency_ms": latency_ms
            }
        except Exception as e:
            studio_logger.error(
                "AI Text generation failed",
                extra={"extra_attrs": {"error": str(e)}}
            )
            raise StudioException(
                error_code="AI_GENERATION_FAILED",
                message=f"Text generation provider fault: {str(e)}",
                status_code=502
            )

class VoiceSynthesisAdapter(BaseAIAdapter):
    """
    Exposes unified interface to trigger text-to-speech tasks.
    """
    def generate(self, prompt: str, **kwargs) -> Dict[str, Any]:
        # Mimic voice synthesizer adapters
        voice_id = kwargs.get("voice_id", "sys_aurora")
        start_time = time.time()
        
        # Simulate processing delay
        time.sleep(0.1)
        latency_ms = int((time.time() - start_time) * 1000)
        
        return {
            "status": "success",
            "audio_url": f"/storage/tts_{uuid_short()}.wav",
            "duration": 5.2,
            "latency_ms": latency_ms
        }

class VisionGenerationAdapter(BaseAIAdapter):
    """
    Exposes unified interface to request storyboard image diffusion triggers.
    """
    def generate(self, prompt: str, **kwargs) -> Dict[str, Any]:
        start_time = time.time()
        time.sleep(0.2)
        latency_ms = int((time.time() - start_time) * 1000)
        
        return {
            "status": "success",
            "image_url": f"/storage/diffusion_{uuid_short()}.png",
            "latency_ms": latency_ms
        }

def uuid_short() -> str:
    import uuid
    return uuid.uuid4().hex[:8]
