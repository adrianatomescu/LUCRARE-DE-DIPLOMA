"""Vizualizator generic, read-only, al tabelelor din baza de date — pentru admin."""
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import inspect
from sqlalchemy.orm import Session

from app.db.database import get_db, engine
from app.api.deps import require_admin
from app.models import (
    user, alert, rule, bank_account, notification,
)

router = APIRouter(prefix="/database", tags=["database"])

# Mapare explicită nume-tabel -> model SQLAlchemy. Whitelist intenționat —
# nu se acceptă nume de tabel arbitrare, ca să evităm orice risc de tip
# SQL injection prin parametrul de rută.
TABLE_MODELS = {
    "users": user.User,
    "alerts": alert.Alert,
    "alert_history": alert.AlertHistory,
    "bank_accounts": bank_account.BankAccount,
    "notifications": notification.Notification,
    "risk_thresholds": rule.RiskThreshold,
    "classification_rules": rule.ClassificationRule,
}


@router.get("/tables", response_model=List[str])
def list_tables(_=Depends(require_admin)):
    inspector = inspect(engine)
    existing = set(inspector.get_table_names())
    return [name for name in TABLE_MODELS if name in existing]


@router.get("/tables/{table_name}")
def get_table_rows(
    table_name: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    model = TABLE_MODELS.get(table_name)
    if model is None:
        raise HTTPException(status_code=404, detail="Tabel necunoscut")

    mapper = inspect(model)
    columns = [c.key for c in mapper.columns]

    total = db.query(model).count()
    rows = (
        db.query(model)
        .order_by(mapper.primary_key[0])
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    def serialize(row):
        out = {}
        for col in columns:
            value = getattr(row, col)
            out[col] = value.value if hasattr(value, "value") else (
                value.isoformat() if hasattr(value, "isoformat") else value
            )
        return out

    return {
        "table": table_name,
        "columns": columns,
        "rows": [serialize(r) for r in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
    }
