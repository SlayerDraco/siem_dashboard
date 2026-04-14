"""
Core configuration using Pydantic Settings
"""
from typing import List
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # App
    APP_NAME: str = "SIEM Platform"
    SECRET_KEY: str = "supersecretkey-change-in-production-use-256bit"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # CORS
    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    # Elasticsearch
    ES_HOST: str = "http://localhost:9200"
    ES_USERNAME: str = "elastic"
    ES_PASSWORD: str = "changeme"
    ES_LOG_INDEX: str = "siem-logs"
    ES_ALERT_INDEX: str = "siem-alerts"
    ES_INDEX_PREFIX: str = "siem"

    # Redis
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_DB: int = 0
    REDIS_LOG_QUEUE: str = "siem:log_queue"
    REDIS_ALERT_CHANNEL: str = "siem:alerts"

    # Syslog
    SYSLOG_UDP_HOST: str = "0.0.0.0"
    SYSLOG_UDP_PORT: int = 5514
    SYSLOG_TCP_HOST: str = "0.0.0.0"
    SYSLOG_TCP_PORT: int = 5515

    # GeoIP
    GEOIP_DB_PATH: str = "./infra/geoip/GeoLite2-City.mmdb"
    GEOIP_API_KEY: str = ""

    # Threat Intel
    THREAT_INTEL_API_KEY: str = ""
    THREAT_INTEL_API_URL: str = "https://api.abuseipdb.com/api/v2/check"

    # Processing
    WORKER_BATCH_SIZE: int = 100
    WORKER_SLEEP_MS: int = 100

    # Anomaly Detection
    ZSCORE_WINDOW_MINUTES: int = 60
    ZSCORE_THRESHOLD: float = 3.0
    SPIKE_MULTIPLIER: float = 3.0

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
