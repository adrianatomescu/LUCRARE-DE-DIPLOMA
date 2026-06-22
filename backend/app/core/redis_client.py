"""Redis client and helpers used across CoreShield.

Trei use case-uri:
  1. Token blacklist pentru logout securizat.
  2. Rate limiting pe autentificare.
  3. Notificări via pub/sub către conturile bancare.

Clientul se inițializează o singură dată la startup (vezi main.py) și se
injectează ca dependency FastAPI prin `get_redis`.
"""
import json
from typing import Optional
import redis.asyncio as aioredis
from app.core.config import settings

NOTIFICATIONS_CHANNEL = "notifications"

_redis: Optional[aioredis.Redis] = None


async def init_redis() -> Optional[aioredis.Redis]:
    """Creează clientul Redis global. Tolerant la indisponibilitate."""
    global _redis
    try:
        # health_check_interval trimite periodic PING pe conexiunile inactive,
        # ca să prevenim deconectarea pub/sub-ului din cauza unui timeout de idle.
        _redis = aioredis.from_url(
            settings.REDIS_URL, decode_responses=True,
            health_check_interval=20, socket_keepalive=True,
        )
        await _redis.ping()
        print("✓ Redis connected")
    except Exception as e:  # nu blocăm pornirea backend-ului dacă Redis lipsește
        print(f"⚠ Redis unavailable: {e}")
        _redis = None
    return _redis


async def close_redis():
    global _redis
    if _redis is not None:
        await _redis.close()
        _redis = None


def get_redis_client() -> Optional[aioredis.Redis]:
    """Returnează clientul global (poate fi None dacă Redis e indisponibil)."""
    return _redis


async def get_redis() -> Optional[aioredis.Redis]:
    """Dependency FastAPI."""
    return _redis


async def publish_notification(payload: dict) -> bool:
    """Publică un mesaj pe canalul `notifications`. Întoarce False dacă Redis
    e indisponibil (worker-ul nu va primi nimic, dar fluxul nu se blochează)."""
    if _redis is None:
        return False
    try:
        await _redis.publish(NOTIFICATIONS_CHANNEL, json.dumps(payload))
        return True
    except Exception as e:
        print(f"⚠ Redis publish failed: {e}")
        return False
