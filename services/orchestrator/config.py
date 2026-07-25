import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import model_validator

WEAK_SECRET_FALLBACK = "super-secret-key-that-should-be-changed-in-production-1234567890"

class Settings(BaseSettings):
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DATABASE_URL: str = os.getenv("DATABASE_URL", "postgresql+asyncpg://postgres:secretpassword@localhost:5432/filmai_studio_dev")
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", WEAK_SECRET_FALLBACK)
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 120
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    DEFAULT_CREDITS: float = 100.0

    @model_validator(mode="after")
    def validate_production_security(self):
        if self.ENVIRONMENT == "production":
            if self.JWT_SECRET_KEY == WEAK_SECRET_FALLBACK or len(self.JWT_SECRET_KEY) < 32:
                raise ValueError("Production mode requires a strong JWT_SECRET_KEY of at least 32 characters.")
            if "secretpassword" in self.DATABASE_URL:
                raise ValueError("Production mode must not use default database credentials.")
        return self

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
