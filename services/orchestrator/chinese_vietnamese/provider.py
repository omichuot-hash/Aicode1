import time
import random
from typing import List, Dict, Any

class BaseAIProvider:
    def __init__(self, model_name: str, api_key: str = None):
        self.model_name = model_name
        self.api_key = api_key

    async def translate(self, text: str, prompt: str) -> str:
        raise NotImplementedError()

    async def health_check(self) -> bool:
        raise NotImplementedError()

class MockAIProvider(BaseAIProvider):
    """
    Mock AI Provider mimicking LLM translator endpoints 
    without consuming rate limits or credentials keys.
    """
    async def translate(self, text: str, prompt: str) -> str:
        if not text:
            return ""
            
        # Simulate network delay
        time.sleep(0.05)
        
        # Simple word-by-word substitution map for mockup E2E runs
        mock_vocabulary = {
            "苏辰": "Tô Thần",
            "你好": "Xin chào",
            "再见": "Tạm biệt",
            "降龙十八掌": "Hàng Long Thập Bát Chưởng",
            "青云门": "Thanh Vân Môn",
            "剧本": "Kịch bản"
        }
        
        result = text
        for cn, vi in mock_vocabulary.items():
            if cn in result:
                result = result.replace(cn, vi)
                
        # If no mock mapping is hit, append a suffix mimicking translation
        if result == text:
            result = f"[Dịch]: {text}"
            
        return result

    async def health_check(self) -> bool:
        return True
