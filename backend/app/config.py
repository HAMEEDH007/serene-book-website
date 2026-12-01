from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    app_name: str = "Serene Book Website"
    secret_key: str = "serene-book-dev-secret-change-me-in-production-32bytes"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days
    database_url: str = "sqlite:///./serene_books.db"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    stripe_secret_key: str = ""
    stripe_webhook_secret: str = ""
    frontend_base_url: str = "http://localhost:5173"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def stripe_enabled(self) -> bool:
        return bool(self.stripe_secret_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
