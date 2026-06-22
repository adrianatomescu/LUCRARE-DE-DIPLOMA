import asyncio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.db.database import engine, ensure_alert_workflow_columns, ensure_two_factor_email_column
from app.models import user, alert, rule, bank_account, notification, login_challenge  # noqa: trigger table creation
from app.db.database import Base
from app.api.routes import (
    auth, users, alerts, dashboard, rules, bank_accounts, notifications, system, audit,
    database, reports, manager_alerts,
)
from app.core.redis_client import init_redis, close_redis
from app.core.notification_worker import notification_worker

app = FastAPI(title="CoreShield API", version="1.0.0", description="SOAR Platform Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://frontend:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create tables
Base.metadata.create_all(bind=engine)
ensure_alert_workflow_columns()
ensure_two_factor_email_column()

_worker_task: asyncio.Task | None = None


@app.on_event("startup")
async def startup_event():
    # Seed
    try:
        from app.db.seed import seed
        seed()
        ensure_two_factor_email_column()
    except Exception as e:
        print(f"Seed warning: {e}")

    # Redis + notification worker
    await init_redis()
    global _worker_task
    _worker_task = asyncio.create_task(notification_worker())


@app.on_event("shutdown")
async def shutdown_event():
    global _worker_task
    if _worker_task:
        _worker_task.cancel()
    await close_redis()


app.include_router(auth.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(alerts.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(rules.router, prefix="/api")
app.include_router(bank_accounts.router, prefix="/api")
app.include_router(notifications.router, prefix="/api")
app.include_router(system.router, prefix="/api")
app.include_router(audit.router, prefix="/api")
app.include_router(database.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(manager_alerts.router, prefix="/api")


@app.get("/health")
def health():
    return {"status": "ok", "service": "CoreShield API"}
