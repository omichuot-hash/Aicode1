import logging
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from services.orchestrator.infrastructure.provider_center import AIProviderCenter

logger = logging.getLogger("AgentRuntime")

class BaseAgent:
    def __init__(self, role: str, system_prompt: str):
        self.role = role
        self.system_prompt = system_prompt
        self.provider_center = AIProviderCenter()

    async def execute_task(
        self,
        prompt: str,
        workspace_id: str,
        db: AsyncSession,
        override_provider: Optional[str] = None
    ) -> Dict[str, Any]:
        """Format parameters, append system prompts, and route call through provider center."""
        provider = override_provider or "openai"
        payload = {
            "prompt": f"System Prompt: {self.system_prompt}\nUser Prompt: {prompt}"
        }
        # Enforce failover fallbacks (e.g. openai -> gemini -> claude)
        fallbacks = ["gemini", "claude"]
        
        result = await self.provider_center.call_provider(
            provider=provider,
            task_type=self.role,
            payload=payload,
            workspace_id=workspace_id,
            db=db,
            failover_list=fallbacks
        )
        return {
            "agent_role": self.role,
            "success": True,
            "data": result["output"]
        }

class DirectorAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            role="director",
            system_prompt="You are a professional film director. Align pacing, layouts, and rhythmic scenes."
        )

class ScreenwriterAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            role="screenwriter",
            system_prompt="You are an award-winning screenwriter. Output valid Fountain-format screenplays."
        )

class StoryboardAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            role="storyboard",
            system_prompt="You are a storyboard illustrator. Convert scene descriptions to image prompts."
        )

class CharacterAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            role="character_designer",
            system_prompt="You are a character designer. Manage consistent styling seeds."
        )

class VoiceAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            role="voice_producer",
            system_prompt="You are a voice director. Set emotional attributes and speech stable scales."
        )

class SubtitleQAAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            role="subtitle_qa",
            system_prompt="You are a timed-text editor. Audit timeline spacing overlaps and CPS metrics."
        )

class RenderAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            role="render_technician",
            system_prompt="You are a rendering pipeline manager. stitching dynamic clips into composites."
        )
