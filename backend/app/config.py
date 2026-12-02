import os
import secrets
from typing import List
from pydantic_settings import BaseSettings

_FALLBACK_AUTH_SECRET = secrets.token_urlsafe(32)


class Settings(BaseSettings):
    APP_NAME: str = "Government Hospital API"
    APP_ENV: str = "development"
    DEBUG: bool = True
    HOST: str = "127.0.0.1"
    PORT: int = 8000
    DATABASE_URL: str = "sqlite:///./hospital.db"
    FRONTEND_ORIGIN: str = "http://localhost:3000"
    ADDITIONAL_ALLOWED_ORIGINS: str = "http://127.0.0.1:3000,http://localhost:5173"
    DEMO_MODE: bool = True
    HOSPITAL_NAME: str = "Government Hospital Institute of Medical Sciences & Hospital"

    # Authentication & Session settings
    AUTH_SECRET_KEY: str = ""
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    AUTH_COOKIE_NAME: str = "gh_access_token"
    MAX_LOGIN_ATTEMPTS: int = 5
    LOCKOUT_MINUTES: int = 10

    # Hospital coordinates for ambulance simulation
    HOSPITAL_LAT: float = 17.5939          # Dundigal, Hyderabad
    HOSPITAL_LNG: float = 78.3990

    # Location privacy: purge exact GPS coords after this many hours (default 24)
    LOCATION_PURGE_HOURS: int = 24

    # Rate limit for public emergency case creation (requests per minute per IP)
    EMERGENCY_RATE_LIMIT: int = 5

    @property
    def effective_auth_secret(self) -> str:
        return self.AUTH_SECRET_KEY.strip() or _FALLBACK_AUTH_SECRET

    @property
    def is_production(self) -> bool:
        return self.APP_ENV.lower() == "production"

    @property
    def cors_origins(self) -> List[str]:
        origins = [self.FRONTEND_ORIGIN.strip()]
        if self.ADDITIONAL_ALLOWED_ORIGINS:
            for extra in self.ADDITIONAL_ALLOWED_ORIGINS.split(","):
                extra_clean = extra.strip()
                if extra_clean and extra_clean not in origins:
                    origins.append(extra_clean)
        return origins

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = True


settings = Settings()
