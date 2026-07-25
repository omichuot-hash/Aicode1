import pytest
from services.orchestrator.infrastructure.config_manager import AppConfig, WEAK_SECRET_FALLBACK

def test_development_config_defaults():
    config = AppConfig(ENVIRONMENT="development")
    assert config.ENVIRONMENT == "development"
    assert config.JWT_SECRET_KEY is not None

def test_production_fail_fast_weak_secret():
    with pytest.raises(Exception) as exc_info:
        AppConfig(
            ENVIRONMENT="production",
            JWT_SECRET_KEY=WEAK_SECRET_FALLBACK,
            DATABASE_URL="postgresql+asyncpg://user:strongpass@prod-db:5432/filmai"
        )
    assert "JWT_SECRET_KEY" in str(exc_info.value) or "Validation" in str(exc_info.value)

def test_production_fail_fast_weak_db_password():
    with pytest.raises(Exception) as exc_info:
        AppConfig(
            ENVIRONMENT="production",
            JWT_SECRET_KEY="a_very_strong_production_secret_key_32_chars!",
            DATABASE_URL="postgresql+asyncpg://postgres:secretpassword@prod-db:5432/filmai"
        )
    assert "database credentials" in str(exc_info.value) or "Validation" in str(exc_info.value)

def test_production_valid_config():
    config = AppConfig(
        ENVIRONMENT="production",
        JWT_SECRET_KEY="a_very_strong_production_secret_key_32_chars!",
        DATABASE_URL="postgresql+asyncpg://prod_user:secure_prod_password_999@prod-db:5432/filmai_prod"
    )
    assert config.ENVIRONMENT == "production"
