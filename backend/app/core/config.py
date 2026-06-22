from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql://coreshield:coreshield123@localhost:5432/coreshield_db"
    REDIS_URL: str = "redis://localhost:6379"
    SECRET_KEY: str = "coreshield-secret-key-change-in-production-32chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    ML_API_URL: str = "http://ml:8001"
    TWO_FACTOR_EXPIRE_MINUTES: int = 10
    TWO_FACTOR_OVERRIDE_EMAIL: str = ""

    class Config:
        env_file = ".env"


settings = Settings()
