import random
from datetime import datetime
from typing import List

import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.bank_account import BankAccount
from app.models.alert import (
    Alert, AlertHistory, AlertStatus, RiskLevel, AutomatedAction,
    AlertType, Severity, SourceIPReputation, AffectedAsset,
)
from app.schemas.bank_account import BankAccountCreate, BankAccountResponse, BankAccountDetail
from app.schemas.alert import AlertResponse
from app.api.deps import require_admin
from app.core.config import settings
from app.core.automation import apply_automation

router = APIRouter(prefix="/bank-accounts", tags=["bank-accounts"])

ALERT_TYPES = [t.value for t in AlertType]
ASSETS = [a.value for a in AffectedAsset]
REPUTATIONS = [r.value for r in SourceIPReputation]

# Profilul de risc al contului influențează probabilitatea unei alerte severe
RISK_PROFILE_WEIGHTS = {
    "low":    {"sev": [60, 30, 10], "rep": [40, 35, 20, 5]},
    "medium": {"sev": [35, 40, 25], "rep": [20, 35, 30, 15]},
    "high":   {"sev": [15, 35, 50], "rep": [10, 25, 35, 30]},
}


def _account_counts(db: Session, account_id: int):
    total = db.query(func.count(Alert.id)).filter(Alert.bank_account_id == account_id).scalar() or 0
    active = (
        db.query(func.count(Alert.id))
        .filter(Alert.bank_account_id == account_id, Alert.status != AlertStatus.RESOLVED)
        .scalar()
        or 0
    )
    return total, active


@router.get("/", response_model=List[BankAccountResponse])
def list_bank_accounts(db: Session = Depends(get_db), _=Depends(require_admin)):
    return db.query(BankAccount).order_by(BankAccount.id).all()


@router.post("/", response_model=BankAccountResponse, status_code=201)
def create_bank_account(data: BankAccountCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    if db.query(BankAccount).filter(BankAccount.account_number == data.account_number).first():
        raise HTTPException(status_code=400, detail="Account number already exists")
    account = BankAccount(**data.model_dump())
    db.add(account)
    db.commit()
    db.refresh(account)
    return account


@router.get("/{account_id}", response_model=BankAccountDetail)
def get_bank_account(account_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    account = db.query(BankAccount).filter(BankAccount.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Bank account not found")
    total, active = _account_counts(db, account_id)
    resp = BankAccountDetail.model_validate(account)
    resp.alert_count = total
    resp.active_alert_count = active
    return resp


@router.post("/{account_id}/generate-alert", response_model=AlertResponse, status_code=201)
async def generate_alert(account_id: int, db: Session = Depends(get_db), current_user=Depends(require_admin)):
    """Demo: generează o alertă random pentru cont, o clasifică prin ML și
    pornește fluxul de automatizare."""
    account = db.query(BankAccount).filter(BankAccount.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Bank account not found")

    weights = RISK_PROFILE_WEIGHTS.get(account.risk_profile, RISK_PROFILE_WEIGHTS["low"])
    alert_type = random.choice(ALERT_TYPES)
    severity = random.choices(["low", "medium", "high"], weights=weights["sev"])[0]
    reputation = random.choices(REPUTATIONS, weights=weights["rep"])[0]
    asset = random.choice(ASSETS)
    failed_attempts = random.randint(1, 30) if alert_type == "failed_login" else 0
    is_internal = random.random() < 0.4
    source_ip = f"{random.randint(10, 203)}.{random.randint(0, 255)}.{random.randint(0, 255)}.{random.randint(1, 254)}"

    prev_count = (
        db.query(func.count(Alert.id)).filter(Alert.bank_account_id == account_id).scalar() or 0
    )

    alert = Alert(
        title=f"{alert_type.replace('_', ' ').title()} pe contul {account.account_number}",
        description=f"Alertă generată pentru contul {account.owner_name} ({account.account_number}).",
        alert_type=AlertType(alert_type),
        severity=Severity(severity),
        source_ip=source_ip,
        source_ip_reputation=SourceIPReputation(reputation),
        failed_attempts=failed_attempts,
        affected_asset=AffectedAsset(asset),
        hour_of_day=random.randint(0, 23),
        is_internal_ip=is_internal,
        previous_alerts_count=min(prev_count, 20),
        bank_account_id=account_id,
        status=AlertStatus.NEW,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    db.add(AlertHistory(alert_id=alert.id, action="Alert generated (demo)", performed_by=current_user.username))
    db.commit()

    # Clasificare ML
    payload = {
        "alert_type": alert.alert_type.value,
        "severity": alert.severity.value,
        "source_ip_reputation": alert.source_ip_reputation.value,
        "failed_attempts": alert.failed_attempts,
        "affected_asset": alert.affected_asset.value,
        "hour_of_day": alert.hour_of_day,
        "is_internal_ip": 1 if alert.is_internal_ip else 0,
        "previous_alerts_count": alert.previous_alerts_count,
    }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(f"{settings.ML_API_URL}/predict", json=payload)
            resp.raise_for_status()
            result = resp.json()
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"ML service unavailable: {str(e)}")

    alert.risk_level = RiskLevel(result["risk_level"])
    alert.risk_score = result["risk_score"]
    db.add(AlertHistory(alert_id=alert.id, action=f"Alert classified as {result['risk_level']}", performed_by="system"))

    # Automatizare post-ML
    outcome = apply_automation(db, alert)
    for h in outcome["history"]:
        db.add(h)
    db.commit()
    db.refresh(alert)
    return alert
