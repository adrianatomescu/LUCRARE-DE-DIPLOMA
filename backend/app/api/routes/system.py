import httpx
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.api.deps import require_admin
from app.core.config import settings
from app.core.redis_client import get_redis_client

router = APIRouter(prefix="/system", tags=["system"])


@router.get("/status")
async def system_status(db: Session = Depends(get_db), _=Depends(require_admin)):
    services = []

    # Backend API (dacă răspundem, e online)
    services.append({"name": "Backend API", "status": "online", "detail": "/health"})

    # PostgreSQL
    try:
        db.execute(text("SELECT 1"))
        services.append({"name": "PostgreSQL", "status": "online", "detail": "conexiune OK"})
    except Exception as e:
        services.append({"name": "PostgreSQL", "status": "offline", "detail": str(e)[:80]})

    # Redis
    redis_client = get_redis_client()
    if redis_client is not None:
        try:
            await redis_client.ping()
            services.append({"name": "Redis", "status": "online", "detail": "ping OK"})
        except Exception as e:
            services.append({"name": "Redis", "status": "offline", "detail": str(e)[:80]})
    else:
        services.append({"name": "Redis", "status": "offline", "detail": "client neinițializat"})

    # ML API
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(f"{settings.ML_API_URL}/health")
            resp.raise_for_status()
            data = resp.json()
            detail = "model încărcat" if data.get("model_loaded") else "model neîncărcat"
            services.append({"name": "ML API", "status": "online", "detail": detail})
    except Exception as e:
        services.append({"name": "ML API", "status": "offline", "detail": str(e)[:80]})

    return {"services": services}
