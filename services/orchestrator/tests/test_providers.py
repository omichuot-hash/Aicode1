import pytest
from services.orchestrator.model_provider import ModelProviderGateway, FakeTranslationProvider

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

def test_fake_translation_provider_batch():
    provider = FakeTranslationProvider(target_lang="vi")
    cues = [
        {"id": "cue-1", "sequence_num": 1, "source_text": "Hello world"},
        {"id": "cue-2", "sequence_num": 2, "source_text": "Welcome to FilmAI"}
    ]
    res = provider.translate_batch(cues)
    assert len(res) == 2
    assert "[Dịch tự động CI]: Hello world" in res[0]["target_text"]
    assert res[0]["status"] == "ai_proposed"
