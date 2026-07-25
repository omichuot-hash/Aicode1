from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field, ValidationError, model_validator

WEAK_SECRET_FALLBACK = "super-secret-key-that-should-be-changed-in-production-1234567890"

class AppConfig(BaseSettings):
    """
    Unified Application Environment & Configuration Manager.
    Validates dynamic settings types and checks runtime environment profiles.
    """
    ENVIRONMENT: str = Field(default="development", pattern="^(development|production|test)$")
    DATABASE_URL: str = Field(default="postgresql+asyncpg://postgres:secretpassword@localhost:5432/filmai_studio_dev")
    JWT_SECRET_KEY: str = Field(default=WEAK_SECRET_FALLBACK)
    JWT_ALGORITHM: str = Field(default="HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=120, ge=1)
    REFRESH_TOKEN_EXPIRE_DAYS: int = Field(default=7, ge=1)
    DEFAULT_CREDITS: float = Field(default=100.0, ge=0.0)
    
    # Storage settings
    STORAGE_LOCAL_PATH: str = Field(default="storage")
    STORAGE_MAX_SIZE_BYTES: int = Field(default=100 * 1024 * 1024)  # 100MB default limit
    
    # Rate limit settings
    RATE_LIMIT_PER_MINUTE: int = Field(default=60, ge=1)

    @model_validator(mode="after")
    def validate_production_security(self):
        if self.ENVIRONMENT == "production":
            if self.JWT_SECRET_KEY == WEAK_SECRET_FALLBACK or len(self.JWT_SECRET_KEY) < 32:
                raise ValueError("Production mode requires a strong JWT_SECRET_KEY of at least 32 characters.")
            if "secretpassword" in self.DATABASE_URL:
                raise ValueError("Production mode must not use default database credentials.")
        return self
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

def load_validated_config() -> AppConfig:
    """
    Loads AppConfig and catches configuration environment issues.
    """
    try:
        return AppConfig()
    except ValidationError as e:
        raise RuntimeError(f"Application configuration loading failed: {e.errors()}")

# Singleton validated config instances reference
infra_config = load_validated_config()
