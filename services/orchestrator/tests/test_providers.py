import pytest
from services.orchestrator.model_provider import ModelProviderGateway

def test_successful_primary_provider():
    keys = {"gemini": "KEY_GEMINI", "openai": "KEY_OPENAI"}
    priorities = ["gemini", "openai"]
    
    gateway = ModelProviderGateway(keys, priorities)
    res = gateway.run_prompt_with_fallback("Hello Control")
    
    # Assert primary provider returns output
    assert res["provider"] == "gemini"
    assert "Gemini" in res["text"]

def test_rate_limit_fallback():
    keys = {"gemini": "KEY_GEMINI", "openai": "KEY_OPENAI"}
    priorities = ["gemini", "openai"]
    
    gateway = ModelProviderGateway(keys, priorities)
    
    # Trigger mock rate limit on Gemini (prompt starting with LIMIT)
    res = gateway.run_prompt_with_fallback("LIMIT check warning")
    
    # Assert fallback loops to OpenAI
    assert res["provider"] == "openai"
    assert "OpenAI" in res["text"]

def test_all_providers_fail_raises_error():
    keys = {"gemini": "KEY_GEMINI", "openai": "KEY_OPENAI"}
    priorities = ["gemini", "openai"]
    
    gateway = ModelProviderGateway(keys, priorities)
    
    # Trigger errors on all (starts with LIMIT to fail Gemini, and starts with LIMIT ERROR to fail OpenAI)
    with pytest.raises(RuntimeError) as exc_info:
        gateway.run_prompt_with_fallback("LIMIT ERROR crash loop")
        
    assert "All model providers failed" in str(exc_info.value)
    assert "Provider gemini failed" in str(exc_info.value)
    assert "Provider openai failed" in str(exc_info.value)
