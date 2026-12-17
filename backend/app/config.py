from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    google_api_key: str = ""
    groq_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    groq_model: str = "openai/gpt-oss-120b"
    data_dir: str = "data"
    max_upload_mb: int = 10
    max_pages: int = 200
    min_similarity: float = 0.45  # tune with evals
    rate_limit_per_minute: int = 20
    max_context_chars: int = 16000

settings = Settings()
