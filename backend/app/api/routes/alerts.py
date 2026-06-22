import random
from typing import List, Optional
from datetime import datetime
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import case, nullslast, func
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.alert import (
    Alert, AlertHistory, AlertStatus, RiskLevel, AutomatedAction,
    AlertType, Severity, SourceIPReputation, AffectedAsset,
)
from app.models.user import UserRole
from app.models.bank_account import BankAccount
from app.schemas.alert import (
    AlertCreate, AlertUpdate, AlertResponse, InvestigateRequest, ResolveWorkflowRequest,
    ExecuteResolutionActionRequest, ResolutionAction,
)
from app.api.deps import get_current_user, require_role
from app.models.user import User
from app.core.config import settings
from app.core.automation import apply_automation, create_client_notification
from app.core.redis_client import publish_notification

router = APIRouter(prefix="/alerts", tags=["alerts"])

READ_ROLES = (UserRole.ADMINISTRATOR, UserRole.SECURITY_ANALYST, UserRole.SECURITY_ENGINEER,
              UserRole.MANAGER, UserRole.AUDITOR)
# Gestionare/rezolvare alerte (status, clasificare, workflow) — NU include
# crearea manuală de alerte noi (vezi CREATE_ROLES).
MANAGE_ROLES = (UserRole.ADMINISTRATOR, UserRole.SECURITY_ANALYST, UserRole.SECURITY_ENGINEER)
# Doar adminul poate crea manual alerte noi — analistul gestionează și
# rezolvă alertele care îi sunt atribuite, nu le adaugă el însuși.
CREATE_ROLES = (UserRole.ADMINISTRATOR,)


def _ensure_analyst_owns_alert(alert: Alert, current_user: User) -> None:
    """Un analist poate lucra doar pe alertele care i-au fost atribuite."""
    if (
        current_user.role == UserRole.SECURITY_ANALYST
        and alert.assigned_user_id != current_user.id
    ):
        raise HTTPException(status_code=403, detail="Alerta nu este atribuită analistului curent")


async def _trigger_resolution_notification(db: Session, alert: Alert):
    """Creează (dacă e cazul) și publică notificarea către clientul bancar
    afectat, la trecerea unei alerte în RESOLVED. Reutilizat de toate căile
    de rezolvare (PUT status simplu sau workflow-ul pe etape)."""
    notif = create_client_notification(db, alert)
    if notif:
        db.add(AlertHistory(
            alert_id=alert.id,
            action="Notificare către client pusă în coadă (Redis)",
            performed_by="system",
        ))
        db.commit()
        db.refresh(alert)
        await publish_notification({
            "notification_id": notif.id,
            "alert_id": alert.id,
            "bank_account_id": alert.bank_account_id,
            "account_number": alert.bank_account.account_number if alert.bank_account else None,
            "message": notif.message,
        })

# Ordine de prioritate pentru cozile personale (CRITICAL/HIGH primele)
_RISK_RANK = case(
    (Alert.risk_level == RiskLevel.CRITICAL, 4),
    (Alert.risk_level == RiskLevel.HIGH, 3),
    (Alert.risk_level == RiskLevel.MEDIUM, 2),
    (Alert.risk_level == RiskLevel.LOW, 1),
    else_=0,
)


@router.get("/", response_model=List[AlertResponse])
def list_alerts(
    risk_level: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    event_category: Optional[str] = Query(None),
    assigned_role: Optional[str] = Query(None),
    mine: bool = Query(False),
    resolved: Optional[bool] = Query(None),
    start: Optional[str] = Query(None),
    end: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*READ_ROLES)),
):
    q = db.query(Alert)
    if risk_level:
        q = q.filter(Alert.risk_level == risk_level.upper())
    if status:
        q = q.filter(Alert.status == status.upper())
    if event_category:
        q = q.filter(Alert.event_category == event_category.upper())
    if assigned_role:
        q = q.filter(Alert.assigned_role == assigned_role.upper())
    if mine:
        q = q.filter(Alert.assigned_user_id == current_user.id)
    if resolved is True:
        q = q.filter(Alert.status == AlertStatus.RESOLVED)
    elif resolved is False:
        q = q.filter(Alert.status != AlertStatus.RESOLVED)
    if start:
        try:
            q = q.filter(Alert.created_at >= datetime.fromisoformat(start))
        except ValueError:
            pass
    if end:
        try:
            q = q.filter(Alert.created_at <= datetime.fromisoformat(end))
        except ValueError:
            pass

    if resolved is True:
        return q.order_by(Alert.updated_at.desc()).all()
    if mine:
        return q.order_by(_RISK_RANK.desc(), nullslast(Alert.risk_score.desc()), Alert.created_at.desc()).all()
    return q.order_by(Alert.created_at.desc()).all()


@router.post("/simulate-incoming", response_model=AlertResponse, status_code=201)
async def simulate_incoming_alert(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.SECURITY_ANALYST)),
):
    """Simulează o alertă nouă „venind în timp real" către analistul logat —
    generată random, clasificată prin ML și atribuită direct lui."""
    alert_type = random.choice(list(AlertType))
    severity = random.choice(list(Severity))
    reputation = random.choice(list(SourceIPReputation))
    asset = random.choice(list(AffectedAsset))
    failed_attempts = random.randint(1, 30) if alert_type == AlertType.failed_login else 0
    is_internal = random.random() < 0.5
    source_ip = f"{random.randint(10, 203)}.{random.randint(0, 255)}.{random.randint(0, 255)}.{random.randint(1, 254)}"

    accounts = db.query(BankAccount).all()
    bank_account_id = random.choice(accounts).id if accounts and random.random() < 0.6 else None
    prev_count = db.query(func.count(Alert.id)).scalar() or 0

    alert = Alert(
        title=f"{alert_type.value.replace('_', ' ').title()} detectat",
        description="Alertă generată automat pentru monitorizare live.",
        alert_type=alert_type,
        severity=severity,
        source_ip=source_ip,
        source_ip_reputation=reputation,
        failed_attempts=failed_attempts,
        affected_asset=asset,
        hour_of_day=datetime.utcnow().hour,
        is_internal_ip=is_internal,
        previous_alerts_count=min(prev_count, 20),
        bank_account_id=bank_account_id,
        status=AlertStatus.NEW,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    db.add(AlertHistory(alert_id=alert.id, action="Alertă simulată (live monitoring)", performed_by="system"))
    db.commit()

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

    outcome = apply_automation(db, alert)
    # Atribuirea automată poate alege round-robin orice analist activ —
    # pentru simularea live, forțăm atribuirea către analistul curent.
    alert.assigned_role = "SECURITY_ANALYST"
    alert.assigned_user_id = current_user.id
    for h in outcome["history"]:
        db.add(h)

    db.commit()
    db.refresh(alert)
    return alert


@router.get("/unseen-count")
def get_unseen_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.SECURITY_ANALYST)),
):
    """Numărul de alerte atribuite analistului curent, nevăzute încă, nerezolvate —
    folosit pentru a activa iconița de clopoțel."""
    count = (
        db.query(func.count(Alert.id))
        .filter(
            Alert.assigned_user_id == current_user.id,
            Alert.seen_by_analyst == False,  # noqa: E712
            Alert.status != AlertStatus.RESOLVED,
        )
        .scalar()
    )
    return {"unseen_count": count or 0}


@router.post("/", response_model=AlertResponse, status_code=201)
def create_alert(data: AlertCreate, db: Session = Depends(get_db), current_user: User = Depends(require_role(*CREATE_ROLES))):
    alert = Alert(**data.model_dump())
    db.add(alert)
    db.commit()
    db.refresh(alert)
    history = AlertHistory(alert_id=alert.id, action="Alert created", performed_by=current_user.username)
    db.add(history)
    db.commit()
    db.refresh(alert)
    return alert


@router.get("/{alert_id}", response_model=AlertResponse)
def get_alert(alert_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_role(*READ_ROLES))):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    _ensure_analyst_owns_alert(alert, current_user)
    if alert.assigned_user_id == current_user.id and not alert.seen_by_analyst:
        alert.seen_by_analyst = True
        db.commit()
        db.refresh(alert)
    return alert


@router.put("/{alert_id}", response_model=AlertResponse)
async def update_alert(
    alert_id: int,
    data: AlertUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*MANAGE_ROLES)),
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    _ensure_analyst_owns_alert(alert, current_user)

    if data.status is not None and current_user.role == UserRole.SECURITY_ANALYST:
        raise HTTPException(
            status_code=403,
            detail="Analistul schimbă statusul prin fluxul de investigare și rezolvare",
        )

    became_resolved = False
    if data.status:
        old_status = alert.status
        alert.status = data.status
        history = AlertHistory(
            alert_id=alert.id,
            action=f"Status changed from {old_status.value} to {data.status.value}",
            performed_by=current_user.username,
        )
        db.add(history)
        if data.status == AlertStatus.RESOLVED and old_status != AlertStatus.RESOLVED:
            became_resolved = True

    if data.notes is not None:
        alert.notes = data.notes
        history = AlertHistory(
            alert_id=alert.id,
            action="Notes updated",
            performed_by=current_user.username,
            details=data.notes[:200],
        )
        db.add(history)

    db.commit()
    db.refresh(alert)

    # La RESOLVED → notificare către contul bancar afectat (via Redis pub/sub)
    if became_resolved:
        await _trigger_resolution_notification(db, alert)

    return alert


@router.post("/{alert_id}/investigate", response_model=AlertResponse)
def investigate_alert(
    alert_id: int,
    data: InvestigateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*MANAGE_ROLES)),
):
    """Etapa 1 a workflow-ului SOC: analistul notează ce a investigat și
    alerta trece în IN_PROGRESS."""
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    _ensure_analyst_owns_alert(alert, current_user)
    if alert.status == AlertStatus.RESOLVED:
        raise HTTPException(status_code=409, detail="Alerta este deja rezolvată")

    alert.investigation_notes = data.investigation_notes
    if alert.status == AlertStatus.NEW:
        alert.status = AlertStatus.IN_PROGRESS
    db.add(AlertHistory(
        alert_id=alert.id,
        action="Investigare înregistrată",
        performed_by=current_user.username,
        details=data.investigation_notes[:200],
    ))
    db.commit()
    db.refresh(alert)
    return alert


@router.post("/{alert_id}/actions", response_model=AlertResponse)
def execute_resolution_action(
    alert_id: int,
    data: ExecuteResolutionActionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*MANAGE_ROLES)),
):
    """Execută o acțiune operațională simulată și o păstrează în audit trail."""
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    _ensure_analyst_owns_alert(alert, current_user)
    if alert.status == AlertStatus.RESOLVED:
        raise HTTPException(status_code=409, detail="Alerta este deja rezolvată")
    if not alert.investigation_notes or not alert.investigation_notes.strip():
        raise HTTPException(status_code=409, detail="Salvează investigarea înainte de a executa acțiuni")

    if data.action == ResolutionAction.BLOCK_SOURCE_IP:
        if not alert.source_ip:
            raise HTTPException(status_code=409, detail="Alerta nu conține un IP sursă")
        description = f"IP sursă blocat: {alert.source_ip}"
        alert.automated_action = AutomatedAction.SIMULATED_IP_BLOCK
    elif data.action == ResolutionAction.ISOLATE_AFFECTED_ASSET:
        description = f"Activ izolat: {alert.affected_asset.value.replace('_', ' ')}"
        alert.automated_action = AutomatedAction.SIMULATED_CONTAINMENT
    elif data.action == ResolutionAction.RESET_CREDENTIALS:
        description = "Credențiale invalidate și resetare obligatorie inițiată"
    elif data.action == ResolutionAction.APPLY_FIREWALL_RULE:
        target = alert.source_ip or "traficul asociat alertei"
        description = f"Regulă firewall aplicată pentru: {target}"
        alert.automated_action = AutomatedAction.SIMULATED_IP_BLOCK
    elif data.action == ResolutionAction.PATCH_AFFECTED_ASSET:
        description = f"Patch de securitate aplicat pe: {alert.affected_asset.value.replace('_', ' ')}"
        alert.automated_action = AutomatedAction.SIMULATED_CONTAINMENT
    else:
        description = f"Configurare securizată (hardening): {alert.affected_asset.value.replace('_', ' ')}"
        alert.automated_action = AutomatedAction.SIMULATED_CONTAINMENT

    previous_actions = [item.strip() for item in (alert.action_taken or "").split("\n") if item.strip()]
    if description not in previous_actions:
        previous_actions.append(description)
        alert.action_taken = "\n".join(previous_actions)
        db.add(AlertHistory(
            alert_id=alert.id,
            action=f"Acțiune de răspuns executată: {data.action.value}",
            performed_by=current_user.username,
            details=description,
        ))
        db.commit()
        db.refresh(alert)
    return alert


@router.post("/{alert_id}/resolve-workflow", response_model=AlertResponse)
async def resolve_alert_workflow(
    alert_id: int,
    data: ResolveWorkflowRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*MANAGE_ROLES)),
):
    """Etapa finală a workflow-ului SOC: acțiune luată + categorie de
    rezoluție + notițe finale. Alerta trece în RESOLVED."""
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    _ensure_analyst_owns_alert(alert, current_user)
    if alert.status == AlertStatus.RESOLVED:
        raise HTTPException(status_code=409, detail="Alerta este deja rezolvată")
    if not alert.investigation_notes or not alert.investigation_notes.strip():
        raise HTTPException(status_code=409, detail="Salvează investigarea înainte de rezoluție")

    old_status = alert.status
    alert.action_taken = data.action_taken
    alert.resolution_category = data.resolution_category
    alert.resolution_notes = data.resolution_notes
    alert.status = AlertStatus.RESOLVED

    db.add(AlertHistory(
        alert_id=alert.id,
        action="Acțiune luată înregistrată",
        performed_by=current_user.username,
        details=data.action_taken[:200],
    ))
    db.add(AlertHistory(
        alert_id=alert.id,
        action=f"Alertă rezolvată ({data.resolution_category.value})",
        performed_by=current_user.username,
        details=data.resolution_notes[:200],
    ))
    db.commit()
    db.refresh(alert)

    if old_status != AlertStatus.RESOLVED:
        await _trigger_resolution_notification(db, alert)

    return alert


@router.post("/{alert_id}/classify", response_model=AlertResponse)
async def classify_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*MANAGE_ROLES)),
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    _ensure_analyst_owns_alert(alert, current_user)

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

    # ML: doar nivelul de risc + scor. Restul = automatizare în backend.
    alert.risk_level = RiskLevel(result["risk_level"])
    alert.risk_score = result["risk_score"]

    db.add(AlertHistory(alert_id=alert.id, action=f"Alert classified as {result['risk_level']}", performed_by=current_user.username))
    db.add(AlertHistory(alert_id=alert.id, action=f"Risk score set to {result['risk_score']:.0f}", performed_by="system"))

    outcome = apply_automation(db, alert)
    db.add(AlertHistory(alert_id=alert.id, action=f"Alert assigned to {alert.assigned_role}", performed_by="system"))
    db.add(AlertHistory(alert_id=alert.id, action=f"Recommended action: {alert.recommended_action}", performed_by="system"))
    if alert.automated_action and alert.automated_action != AutomatedAction.NONE:
        db.add(AlertHistory(alert_id=alert.id, action=f"Automated action simulated: {alert.automated_action.value}", performed_by="system"))
    for h in outcome["history"]:
        db.add(h)

    db.commit()
    db.refresh(alert)
    return alert


@router.post("/{alert_id}/notify", response_model=AlertResponse)
async def notify_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    _=Depends(require_role(UserRole.ADMINISTRATOR)),
):
    """Trimite manual notificarea pentru o alertă rezolvată asociată unui cont."""
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    if alert.status != AlertStatus.RESOLVED:
        raise HTTPException(status_code=400, detail="Alert is not resolved")
    if not alert.bank_account_id:
        raise HTTPException(status_code=400, detail="Alert has no associated bank account")

    notif = create_client_notification(db, alert)
    if not notif:
        raise HTTPException(status_code=400, detail="Notification already exists for this alert")
    db.add(AlertHistory(alert_id=alert.id, action="Notificare manuală trimisă către client", performed_by="system"))
    db.commit()
    db.refresh(alert)

    await publish_notification({
        "notification_id": notif.id,
        "alert_id": alert.id,
        "bank_account_id": alert.bank_account_id,
        "account_number": alert.bank_account.account_number if alert.bank_account else None,
        "message": notif.message,
    })
    return alert


@router.get("/{alert_id}/history")
def get_alert_history(
    alert_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*READ_ROLES)),
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    _ensure_analyst_owns_alert(alert, current_user)
    return alert.history
