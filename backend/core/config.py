from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import List


class Settings(BaseSettings):
    DB_SERVER: str
    DB_PORT: int = 8223
    DB_NAME: str
    DB_USER: str
    DB_PASSWORD: str
    DB_DRIVER: str = "ODBC Driver 17 for SQL Server"

    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # 쉼표로 여러 origin 허용 가능
    # 예: http://localhost:5175,http://211.xxx.xxx.xxx:5175
    FRONTEND_URL: str = "http://localhost:5175"

    class Config:
        env_file = ".env"

    @property
    def allowed_origins(self) -> List[str]:
        return [u.strip() for u in self.FRONTEND_URL.split(",") if u.strip()]

    @property
    def connection_string(self) -> str:
        return (
            f"DRIVER={{{self.DB_DRIVER}}};"
            f"SERVER={self.DB_SERVER},{self.DB_PORT};"
            f"DATABASE={self.DB_NAME};"
            f"UID={self.DB_USER};"
            f"PWD={self.DB_PASSWORD};"
            "TrustServerCertificate=yes;"
        )


@lru_cache()
def get_settings() -> Settings:
    return Settings()
