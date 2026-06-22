"""Logica de automatizare aplicată DUPĂ ce ML-ul returnează `risk_level`.

Nu este predicție ML, ci reguli operaționale (SOAR) aplicate pe rezultat:
atribuire rol/utilizator, acțiune simulată, prioritizare, categorisire
EVENT/ALERT/INCIDENT și pregătirea notificărilor.
"""
from datetime import datetime, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.alert import Alert, AlertHistory, AlertStatus, RiskLevel, AutomatedAction
from app.models.user import User, UserRole
from app.models.notification import Notification, NotificationStatus
from app.models.manager_alert import ManagerAlert

# Tipuri tehnice → tratate de Security Engineer
TECH_TYPES = {"system_misconfiguration", "port_scan", "policy_violation"}

# Recomandări predefinite pe tip de alertă (folosite la nivel CRITICAL/INCIDENT)
RECOMMENDATIONS = {
    "failed_login": "Blocați contul afectat, forțați resetarea parolei și analizați IP-ul sursă.",
    "malware_detection": "Izolați stația afectată și rulați un scan complet anti-malware.",
    "data_exfiltration": "Întrerupeți sesiunea, izolați activul și escaladați către management.",
    "privilege_escalation": "Revocați privilegiile escaladate și auditați conturile administrative.",
    "suspicious_ip": "Blocați IP-ul la nivel de firewall și monitorizați activitatea conexă.",
    "port_scan": "Aplicați reguli de firewall și investigați originea scanării.",
    "policy_violation": "Notificați responsabilul de conformitate și documentați incidentul.",
    "system_misconfiguration": "Corectați configurația și revizuiți politica de hardening.",
}


def _pick_least_loaded_user(db: Session, role: UserRole):
    """Round-robin simplu: alege utilizatorul activ cu cele mai puține alerte
    nerezolvate atribuite în prezent."""
    users = db.query(User).filter(User.role == role, User.is_active == True).all()  # noqa: E712
    if not users:
        return None

    def load(u: User) -> int:
        return (
            db.query(func.count(Alert.id))
            .filter(Alert.assigned_user_id == u.id, Alert.status != AlertStatus.RESOLVED)
            .scalar()
            or 0
        )

    return min(users, key=load)


def apply_automation(db: Session, alert: Alert) -> dict:
    """Aplică regulile operaționale pe o alertă deja clasificată de ML.

    Modifică în loc câmpurile alertei. Întoarce un dict cu:
      - history: listă de AlertHistory de adăugat
      - ip_block: True dacă s-a declanșat un blocaj IP simulat (CRITICAL malicious)
    Apelantul face commit-ul.
    """
    if alert.risk_level is None:
        return {"history": [], "ip_block": False}

    previous_assignee_id = alert.assigned_user_id
    previous_role = alert.assigned_role
    rl = alert.risk_level.value
    at = alert.alert_type.value
    rep = alert.source_ip_reputation.value
    tech = at in TECH_TYPES
    score = alert.risk_score or 0

    history: list[AlertHistory] = []
    ip_block = False
    alert.is_priority = False

    if rl == "LOW":
        alert.assigned_role = "UNASSIGNED"
        alert.assigned_user_id = None
        alert.automated_action = AutomatedAction.NONE
        alert.event_category = "EVENT" if score < 15 else "ALERT"
        alert.recommended_action = "Monitorizare și păstrare în evidență."

    elif rl == "MEDIUM":
        role = "SECURITY_ENGINEER" if tech else "SECURITY_ANALYST"
        alert.assigned_role = role
        alert.automated_action = AutomatedAction.NONE
        alert.event_category = "ALERT"
        assignee = _pick_least_loaded_user(db, UserRole(role))
        alert.assigned_user_id = assignee.id if assignee else None
        alert.recommended_action = (
            "Revizuire configurație." if tech else "Atribuire către analist pentru analiză."
        )

    elif rl == "HIGH":
        role = "SECURITY_ENGINEER" if tech else "SECURITY_ANALYST"
        alert.assigned_role = role
        alert.automated_action = AutomatedAction.CREATE_INVESTIGATION_TASK
        alert.is_priority = True
        alert.event_category = "ALERT"
        assignee = _pick_least_loaded_user(db, UserRole(role))
        alert.assigned_user_id = assignee.id if assignee else None
        alert.recommended_action = (
            "Revizuire configurație." if tech else "Investigare imediată."
        )

    else:  # CRITICAL
        alert.is_priority = True
        alert.event_category = "INCIDENT"
        alert.recommended_action = RECOMMENDATIONS.get(at, "Escaladare imediată și containment simulat.")
        if tech:
            alert.assigned_role = "SECURITY_ENGINEER"
            alert.automated_action = AutomatedAction.CREATE_INVESTIGATION_TASK
            assignee = _pick_least_loaded_user(db, UserRole.SECURITY_ENGINEER)
        else:
            alert.assigned_role = "SECURITY_ANALYST"
            assignee = _pick_least_loaded_user(db, UserRole.SECURITY_ANALYST)
            if rep == "malicious":
                alert.automated_action = AutomatedAction.SIMULATED_IP_BLOCK
                ip_block = True
            else:
                alert.automated_action = AutomatedAction.SIMULATED_CONTAINMENT
        alert.assigned_user_id = assignee.id if assignee else None
        # Notificare către Manager (înregistrată în audit trail)
        history.append(AlertHistory(
            alert_id=alert.id,
            action="Manager notificat: incident CRITICAL",
            performed_by="system",
        ))
        if ip_block and alert.source_ip:
            history.append(AlertHistory(
                alert_id=alert.id,
                action=f"Eveniment de blocare IP publicat în Redis pentru {alert.source_ip}",
                performed_by="system",
            ))

    # Corelare: ≥3 alerte HIGH/CRITICAL pe același cont în 24h → INCIDENT
    if alert.bank_account_id:
        since = datetime.utcnow() - timedelta(hours=24)
        correlated = (
            db.query(func.count(Alert.id))
            .filter(
                Alert.bank_account_id == alert.bank_account_id,
                Alert.risk_level.in_([RiskLevel.HIGH, RiskLevel.CRITICAL]),
                Alert.created_at >= since,
            )
            .scalar()
            or 0
        )
        if correlated >= 3 and alert.event_category != "INCIDENT":
            alert.event_category = "INCIDENT"
            history.append(AlertHistory(
                alert_id=alert.id,
                action=f"Escaladat la INCIDENT: {correlated} alerte HIGH/CRITICAL pe contul asociat în 24h",
                performed_by="system",
            ))

    # Notificare în aplicație pentru Manager, de fiecare dată când o alertă
    # este atribuită efectiv unui Security Analyst.
    if alert.assigned_role == "SECURITY_ANALYST" and alert.assigned_user_id:
        # O atribuire nouă trebuie să reactiveze clopoțelul noului analist.
        # O reclasificare care păstrează același analist nu reintroduce alerta
        # în lista de elemente nevăzute.
        if previous_role != "SECURITY_ANALYST" or previous_assignee_id != alert.assigned_user_id:
            alert.seen_by_analyst = False
        db.add(ManagerAlert(
            alert_id=alert.id,
            message=f"Alerta #{alert.id} ({rl}) a fost atribuită unui analist: {alert.title}",
        ))

    return {"history": history, "ip_block": ip_block}


def create_client_notification(db: Session, alert: Alert):
    """Creează (PENDING) o notificare pentru contul bancar afectat de o alertă
    rezolvată. Întoarce notificarea sau None dacă alerta nu are cont asociat sau
    notificarea există deja."""
    if not alert.bank_account_id:
        return None

    existing = (
        db.query(Notification)
        .filter(Notification.alert_id == alert.id)
        .first()
    )
    if existing:
        return None

    notif = Notification(
        bank_account_id=alert.bank_account_id,
        alert_id=alert.id,
        message=f"Alerta de securitate #{alert.id} asociată contului dvs. a fost rezolvată.",
        status=NotificationStatus.PENDING,
    )
    db.add(notif)
    db.flush()  # obține id-ul fără commit complet
    return notif
