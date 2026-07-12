# Platform Service: Agent Runtime

The Agent Runtime governs autonomous tasks by wrapping specialized prompts and directing them to LLM instances via the AI Provider Center.

---

## 1. Supported Agent Roles

1. **Director Agent:** Coordinates storyboards layout consistency, scene break splits, and visual rhythm reviews.
2. **Screenwriter Agent:** Fountain screenplay formatter. Handles script edits, expansions, and tone shifts.
3. **Storyboard Agent:** Maps Fountain descriptors to image prompts for SDXL/Flux frame diffusion.
4. **Character Agent:** Synchronizes seed locking constraints to keep visual face representations consistent.
5. **Voice Agent:** Asserts stability, pace, and pitch attributes inside TTS XTTS synthesizers.
6. **Subtitle QA Agent:** Audits timing conflicts, reading speed limits, overlaps, and layout bounds.
7. **Render Agent:** Planners compiling multitrack timeline clips into final composition renders.

---

## 2. Shared Agent Interface Definition

Each agent is registered as a Python class matching this interface:

```python
class BaseAgent:
    def __init__(self, agent_id: str, role: str, system_prompt: str):
        self.agent_id = agent_id
        self.role = role
        self.system_prompt = system_prompt

    async def execute_prompt(
        self,
        user_prompt: str,
        workspace_id: str,
        db: AsyncSession,
        override_provider: str = None
    ) -> str:
        # 1. Fetch encrypted provider credentials
        # 2. Query target LLM through Provider Center with failover
        # 3. Log token cost usage in database ledger
        pass
```
