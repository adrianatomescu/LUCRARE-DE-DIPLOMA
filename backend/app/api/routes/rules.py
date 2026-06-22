from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.rule import RiskThreshold, ClassificationRule
from app.models.alert import Alert, AlertType, Severity, SourceIPReputation
from app.models.user import UserRole
from app.schemas.rule import (
    RiskThresholdResponse, RiskThresholdUpdate,
    ClassificationRuleResponse, ClassificationRuleUpdate, SimulateRequest, SimulateResponse,
)
from app.api.deps import require_role

router = APIRouter(prefix="/rules", tags=["rules"])

ENGINEER_ADMIN = (UserRole.ADMINISTRATOR, UserRole.SECURITY_ENGINEER)


@router.get("/thresholds", response_model=List[RiskThresholdResponse])
def get_thresholds(db: Session = Depends(get_db), _=Depends(require_role(*ENGINEER_ADMIN))):
    return db.query(RiskThreshold).order_by(RiskThreshold.min_score).all()


@router.put("/thresholds/{level}", response_model=RiskThresholdResponse)
def update_threshold(
    level: str,
    data: RiskThresholdUpdate,
    db: Session = Depends(get_db),
    _=Depends(require_role(*ENGINEER_ADMIN)),
):
    threshold = db.query(RiskThreshold).filter(RiskThreshold.level == level.upper()).first()
    if not threshold:
        raise HTTPException(status_code=404, detail="Threshold not found")
    threshold.min_score = data.min_score
    threshold.max_score = data.max_score
    db.commit()
    db.refresh(threshold)
    return threshold


@router.get("/classification", response_model=List[ClassificationRuleResponse])
def get_rules(db: Session = Depends(get_db), _=Depends(require_role(*ENGINEER_ADMIN))):
    return db.query(ClassificationRule).all()


@router.get("/classification/stats")
def get_rule_stats(db: Session = Depends(get_db), _=Depends(require_role(*ENGINEER_ADMIN))):
    """Pentru fiecare regulă, câte alerte din DB corespund condiției ei."""
    rules = db.query(ClassificationRule).all()
    stats = []
    for rule in rules:
        name = rule.name.lower()
        if "suspicious ip" in name or "critical" in name:
            count = (
                db.query(func.count(Alert.id))
                .filter(
                    Alert.severity == Severity.high,
                    Alert.source_ip_reputation.in_([SourceIPReputation.suspicious, SourceIPReputation.malicious]),
                )
                .scalar()
            )
        elif "failed login" in name:
            count = db.query(func.count(Alert.id)).filter(Alert.failed_attempts > 10).scalar()
        elif "internal" in name:
            count = db.query(func.count(Alert.id)).filter(Alert.is_internal_ip == True).scalar()  # noqa: E712
        elif "exfiltration" in name:
            count = db.query(func.count(Alert.id)).filter(Alert.alert_type == AlertType.data_exfiltration).scalar()
        else:
            count = 0
        stats.append({
            "id": rule.id,
            "name": rule.name,
            "is_active": rule.is_active,
            "affected_alerts": count or 0,
        })
    return stats


@router.put("/classification/{rule_id}/toggle", response_model=ClassificationRuleResponse)
def toggle_rule(rule_id: int, db: Session = Depends(get_db), _=Depends(require_role(*ENGINEER_ADMIN))):
    rule = db.query(ClassificationRule).filter(ClassificationRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    rule.is_active = not rule.is_active
    db.commit()
    db.refresh(rule)
    return rule


@router.put("/classification/{rule_id}", response_model=ClassificationRuleResponse)
def update_rule(
    rule_id: int,
    data: ClassificationRuleUpdate,
    db: Session = Depends(get_db),
    _=Depends(require_role(*ENGINEER_ADMIN)),
):
    rule = db.query(ClassificationRule).filter(ClassificationRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    if data.name is not None:
        rule.name = data.name
    if data.description is not None:
        rule.description = data.description
    if data.impact_score is not None:
        rule.impact_score = data.impact_score
    db.commit()
    db.refresh(rule)
    return rule


@router.post("/simulate", response_model=SimulateResponse)
def simulate_classification(data: SimulateRequest, _=Depends(require_role(*ENGINEER_ADMIN))):
    score = 0.0
    reasons = []

    severity_scores = {"low": 10, "medium": 25, "high": 45}
    score += severity_scores.get(data.severity.lower(), 10)
    reasons.append(f"severitate {data.severity}")

    type_scores = {
        "malware_detection": 30, "data_exfiltration": 35, "privilege_escalation": 30,
        "failed_login": 15, "suspicious_ip": 20, "port_scan": 10,
        "policy_violation": 10, "system_misconfiguration": 15,
    }
    score += type_scores.get(data.alert_type.lower(), 10)
    reasons.append(f"tip alertă: {data.alert_type}")

    if data.is_suspicious_ip:
        score += 20
        reasons.append("IP suspect detectat")

    if data.is_external_source:
        score += 10
        reasons.append("sursă externă")

    if data.failed_attempts > 10:
        score += 15
        reasons.append(f"{data.failed_attempts} tentative eșuate")
    elif data.failed_attempts > 5:
        score += 8

    score = min(score, 100)

    if score <= 30:
        level = "LOW"
    elif score <= 60:
        level = "MEDIUM"
    elif score <= 80:
        level = "HIGH"
    else:
        level = "CRITICAL"

    explanation = f"Scor calculat: {score:.0f}/100. Factori: {', '.join(reasons)}."

    return SimulateResponse(risk_score=score, risk_level=level, explanation=explanation)
