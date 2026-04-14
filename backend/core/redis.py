"""
Redis client initialization and utilities
"""
import json
import logging
import redis.asyncio as aioredis
from core.config import settings

logger = logging.getLogger(__name__)

redis_client: aioredis.Redis | None = None


def get_redis() -> aioredis.Redis:
    if redis_client is None:
        raise RuntimeError("Redis not initialized")
    return redis_client


async def init_redis():
    global redis_client
    redis_client = aioredis.Redis(
        host=settings.REDIS_HOST,
        port=settings.REDIS_PORT,
        db=settings.REDIS_DB,
        decode_responses=True,
    )
    try:
        await redis_client.ping()
        logger.info("Connected to Redis")
    except Exception as e:
        logger.warning(f"Redis connection warning: {e}. Running in degraded mode.")


async def enqueue_log(log_data: dict):
    """Push a log entry to the processing queue"""
    try:
        r = get_redis()
        await r.rpush(settings.REDIS_LOG_QUEUE, json.dumps(log_data))
    except Exception as e:
        logger.error(f"Failed to enqueue log: {e}")


async def publish_alert(alert_data: dict):
    """Publish alert to Redis pub/sub channel"""
    try:
        r = get_redis()
        await r.publish(settings.REDIS_ALERT_CHANNEL, json.dumps(alert_data))
    except Exception as e:
        logger.error(f"Failed to publish alert: {e}")


async def get_queue_length() -> int:
    """Get current log queue length"""
    try:
        r = get_redis()
        return await r.llen(settings.REDIS_LOG_QUEUE)
    except Exception:
        return 0


async def cache_set(key: str, value: dict, ttl: int = 3600):
    """Set a cache value with TTL"""
    try:
        r = get_redis()
        await r.setex(key, ttl, json.dumps(value))
    except Exception as e:
        logger.error(f"Cache set error: {e}")


async def cache_get(key: str) -> dict | None:
    """Get a cached value"""
    try:
        r = get_redis()
        data = await r.get(key)
        return json.loads(data) if data else None
    except Exception:
        return None
