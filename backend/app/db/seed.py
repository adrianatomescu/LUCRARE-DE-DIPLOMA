"""Seed database with initial data."""
from app.db.database import SessionLocal
from app.models.user import User, UserRole
from app.models.alert import Alert, AlertType, Severity, SourceIPReputation, AffectedAsset, AlertStatus, RiskLevel, AutomatedAction
from app.models.rule import RiskThreshold, ClassificationRule
from app.models.bank_account import BankAccount
from app.models.notification import Notification, NotificationStatus
from app.core.security import get_password_hash
from datetime import datetime, timedelta
import random

# Date demo pentru conturi bancare
OWNER_NAMES = [
    "Andrei Popescu", "Maria Ionescu", "Alexandru Dumitru", "Elena Stan", "Cristian Marin",
    "Ioana Gheorghe", "Mihai Constantin", "Ana Diaconu", "Vlad Munteanu", "Gabriela Radu",
    "Florin Tudor", "Diana Stoica", "Bogdan Nistor", "Raluca Barbu", "Adrian Florescu",
    "Simona Lazăr", "Răzvan Ilie", "Carmen Voicu", "Sorin Pavel", "Daniela Crăciun",
    "Tudor Anghel", "Larisa Oprea", "Cătălin Sandu", "Monica Dragomir", "George Enache",
]
ACCOUNT_TYPES = ["checking", "savings", "credit"]
RISK_PROFILES = ["low", "low", "low", "medium", "medium", "high"]
BANK_CODES = ["BTRL", "RNCB", "BRDE", "INGB", "RZBR", "TREZ", "CECE", "BACX"]


def _generate_iban(seed_num: int) -> str:
    bank = random.choice(BANK_CODES)
    digits = "".join(str(random.randint(0, 9)) for _ in range(16))
    check = f"{(seed_num * 7 + 11) % 100:02d}"
    return f"RO{check}{bank}{digits}"


def seed():
    db = SessionLocal()
    try:
        # Users
        if db.query(User).count() == 0:
            users = [
                User(username="admin", email="admin@coreshield.testmail.com", hashed_password=get_password_hash("Admin1234!"), role=UserRole.ADMINISTRATOR),
                User(username="analyst", email="analyst@coreshield.testmail.com", hashed_password=get_password_hash("Analyst1234!"), role=UserRole.SECURITY_ANALYST),
                User(username="engineer", email="engineer@coreshield.testmail.com", hashed_password=get_password_hash("Engineer1234!"), role=UserRole.SECURITY_ENGINEER),
                User(username="manager", email="manager@coreshield.testmail.com", hashed_password=get_password_hash("Manager1234!"), role=UserRole.MANAGER),
                User(username="auditor", email="auditor@coreshield.testmail.com", hashed_password=get_password_hash("Auditor1234!"), role=UserRole.AUDITOR),
            ]
            db.add_all(users)
            db.commit()
            print("✓ Users seeded")

        # Risk thresholds
        if db.query(RiskThreshold).count() == 0:
            thresholds = [
                RiskThreshold(level="LOW", min_score=0, max_score=30),
                RiskThreshold(level="MEDIUM", min_score=31, max_score=60),
                RiskThreshold(level="HIGH", min_score=61, max_score=80),
                RiskThreshold(level="CRITICAL", min_score=81, max_score=100),
            ]
            db.add_all(thresholds)
            db.commit()
            print("✓ Risk thresholds seeded")

        # Classification rules
        if db.query(ClassificationRule).count() == 0:
            rules = [
                ClassificationRule(name="High Severity + Suspicious IP → Critical", description="Dacă severitatea este mare și IP-ul este suspect, alerta devine Critical", is_active=True, impact_score=25.0),
                ClassificationRule(name="Multiple Failed Logins → Risk Increase", description="Dacă există mai mult de 10 autentificări eșuate, scorul de risc crește", is_active=True, impact_score=15.0),
                ClassificationRule(name="Internal Source → Score Reduction", description="Dacă alerta provine dintr-o sursă internă cunoscută, scorul poate rămâne neschimbat", is_active=True, impact_score=-10.0),
                ClassificationRule(name="Data Exfiltration → High Risk", description="Alertele de tip data_exfiltration primesc automat scor ridicat", is_active=True, impact_score=35.0),
            ]
            db.add_all(rules)
            db.commit()
            print("✓ Classification rules seeded")

        # Bank accounts
        if db.query(BankAccount).count() == 0:
            accounts = []
            for i in range(25):
                accounts.append(BankAccount(
                    account_number=_generate_iban(i + 1),
                    owner_name=OWNER_NAMES[i % len(OWNER_NAMES)],
                    account_type=random.choice(ACCOUNT_TYPES),
                    risk_profile=random.choice(RISK_PROFILES),
                    is_active=random.random() > 0.1,
                ))
            db.add_all(accounts)
            db.commit()
            print(f"✓ {len(accounts)} bank accounts seeded")

        # Demo alerts
        if db.query(Alert).count() == 0:
            sample_alerts = [
                Alert(
                    title="Brute Force Attack pe Authentication Server",
                    description="Au fost detectate 25 de autentificări eșuate consecutive de pe un IP extern malicious.",
                    alert_type=AlertType.failed_login,
                    severity=Severity.high,
                    source_ip="185.234.219.55",
                    source_ip_reputation=SourceIPReputation.malicious,
                    failed_attempts=25,
                    affected_asset=AffectedAsset.authentication_server,
                    hour_of_day=2,
                    is_internal_ip=False,
                    previous_alerts_count=9,
                    risk_level=RiskLevel.CRITICAL,
                    risk_score=94,
                    assigned_role="SECURITY_ANALYST",
                    recommended_action="Recommend IP block and urgent investigation",
                    automated_action=AutomatedAction.SIMULATED_IP_BLOCK,
                    status=AlertStatus.NEW,
                ),
                Alert(
                    title="Malware detectat pe Workstation HR-07",
                    description="Antivirus a detectat un fișier executabil suspect pe stația de lucru HR-07.",
                    alert_type=AlertType.malware_detection,
                    severity=Severity.high,
                    source_ip="10.0.1.47",
                    source_ip_reputation=SourceIPReputation.suspicious,
                    failed_attempts=0,
                    affected_asset=AffectedAsset.workstation,
                    hour_of_day=14,
                    is_internal_ip=True,
                    previous_alerts_count=3,
                    risk_level=RiskLevel.HIGH,
                    risk_score=72,
                    assigned_role="SECURITY_ANALYST",
                    recommended_action="Investigate immediately",
                    automated_action=AutomatedAction.CREATE_INVESTIGATION_TASK,
                    status=AlertStatus.IN_PROGRESS,
                    notes="Fișierul a fost izolat de pe stație. Se investighează vectorul de atac.",
                ),
                Alert(
                    title="Tentativă de exfiltrare date din baza de date",
                    description="S-a detectat un volum neobișnuit de mare de date transferate din serverul de baze de date.",
                    alert_type=AlertType.data_exfiltration,
                    severity=Severity.high,
                    source_ip="203.0.113.99",
                    source_ip_reputation=SourceIPReputation.malicious,
                    failed_attempts=0,
                    affected_asset=AffectedAsset.database,
                    hour_of_day=3,
                    is_internal_ip=False,
                    previous_alerts_count=7,
                    risk_level=RiskLevel.CRITICAL,
                    risk_score=97,
                    assigned_role="SECURITY_ANALYST",
                    recommended_action="Escalate immediately and simulate containment",
                    automated_action=AutomatedAction.SIMULATED_CONTAINMENT,
                    status=AlertStatus.NEW,
                ),
                Alert(
                    title="Escaladare privilegii detectată pe server",
                    description="Un utilizator cu privilegii normale a reușit să acceseze resurse rezervate administratorilor.",
                    alert_type=AlertType.privilege_escalation,
                    severity=Severity.medium,
                    source_ip="10.0.2.15",
                    source_ip_reputation=SourceIPReputation.suspicious,
                    failed_attempts=2,
                    affected_asset=AffectedAsset.server,
                    hour_of_day=11,
                    is_internal_ip=True,
                    previous_alerts_count=4,
                    risk_level=RiskLevel.HIGH,
                    risk_score=75,
                    assigned_role="SECURITY_ANALYST",
                    recommended_action="Investigate immediately",
                    automated_action=AutomatedAction.CREATE_INVESTIGATION_TASK,
                    status=AlertStatus.IN_PROGRESS,
                ),
                Alert(
                    title="Scanare porturi detectată",
                    description="S-a detectat o scanare sistematică a porturilor pe infrastructura de rețea.",
                    alert_type=AlertType.port_scan,
                    severity=Severity.medium,
                    source_ip="45.33.32.156",
                    source_ip_reputation=SourceIPReputation.unknown,
                    failed_attempts=0,
                    affected_asset=AffectedAsset.firewall,
                    hour_of_day=22,
                    is_internal_ip=False,
                    previous_alerts_count=1,
                    risk_level=RiskLevel.MEDIUM,
                    risk_score=48,
                    assigned_role="SECURITY_ANALYST",
                    recommended_action="Assign to analyst for review",
                    automated_action=AutomatedAction.NONE,
                    status=AlertStatus.NEW,
                ),
                Alert(
                    title="IP Suspect accesat serviciu cloud",
                    description="Un IP din lista neagră a accesat serviciul cloud al companiei.",
                    alert_type=AlertType.suspicious_ip,
                    severity=Severity.low,
                    source_ip="198.51.100.1",
                    source_ip_reputation=SourceIPReputation.suspicious,
                    failed_attempts=3,
                    affected_asset=AffectedAsset.cloud_service,
                    hour_of_day=9,
                    is_internal_ip=False,
                    previous_alerts_count=2,
                    risk_level=RiskLevel.LOW,
                    risk_score=22,
                    assigned_role="UNASSIGNED",
                    recommended_action="Monitor alert and keep record",
                    automated_action=AutomatedAction.NONE,
                    status=AlertStatus.RESOLVED,
                ),
                Alert(
                    title="Misconfigurare firewall detectată",
                    description="S-a identificat o regulă de firewall care permite trafic neautorizat.",
                    alert_type=AlertType.system_misconfiguration,
                    severity=Severity.medium,
                    source_ip="10.0.0.1",
                    source_ip_reputation=SourceIPReputation.trusted,
                    failed_attempts=0,
                    affected_asset=AffectedAsset.firewall,
                    hour_of_day=10,
                    is_internal_ip=True,
                    previous_alerts_count=0,
                    risk_level=RiskLevel.MEDIUM,
                    risk_score=45,
                    assigned_role="SECURITY_ENGINEER",
                    recommended_action="Review configuration",
                    automated_action=AutomatedAction.NONE,
                    status=AlertStatus.NEW,
                ),
                Alert(
                    title="Încălcare politică de acces",
                    description="Un utilizator a accesat resurse în afara programului de lucru fără autorizare.",
                    alert_type=AlertType.policy_violation,
                    severity=Severity.low,
                    source_ip="10.0.1.82",
                    source_ip_reputation=SourceIPReputation.trusted,
                    failed_attempts=0,
                    affected_asset=AffectedAsset.server,
                    hour_of_day=1,
                    is_internal_ip=True,
                    previous_alerts_count=1,
                    risk_level=RiskLevel.LOW,
                    risk_score=18,
                    assigned_role="UNASSIGNED",
                    recommended_action="Monitor alert and keep record",
                    automated_action=AutomatedAction.NONE,
                    status=AlertStatus.RESOLVED,
                ),
            ]
            db.add_all(sample_alerts)
            db.commit()

            # Asociază alertele cu conturi bancare + setează event_category / is_priority
            accounts = db.query(BankAccount).all()
            analyst_user = db.query(User).filter(User.role == UserRole.SECURITY_ANALYST).first()
            engineer_user = db.query(User).filter(User.role == UserRole.SECURITY_ENGINEER).first()
            for alert in sample_alerts:
                if accounts:
                    alert.bank_account_id = random.choice(accounts).id
                alert.is_priority = alert.risk_level in (RiskLevel.HIGH, RiskLevel.CRITICAL)
                if alert.risk_level == RiskLevel.CRITICAL:
                    alert.event_category = "INCIDENT"
                elif alert.risk_level == RiskLevel.LOW and (alert.risk_score or 0) < 15:
                    alert.event_category = "EVENT"
                else:
                    alert.event_category = "ALERT"
                # Atribuie utilizatorul real corespunzător assigned_role (demo)
                if alert.assigned_role == "SECURITY_ANALYST" and analyst_user:
                    alert.assigned_user_id = analyst_user.id
                elif alert.assigned_role == "SECURITY_ENGINEER" and engineer_user:
                    alert.assigned_user_id = engineer_user.id
            db.commit()
            print(f"✓ {len(sample_alerts)} demo alerts seeded")

        # Demo notifications (una SENT, una PENDING, una FAILED)
        if db.query(Notification).count() == 0:
            resolved_alerts = (
                db.query(Alert)
                .filter(Alert.status == AlertStatus.RESOLVED, Alert.bank_account_id.isnot(None))
                .limit(3)
                .all()
            )
            # asigură că avem cel puțin câteva alerte cu cont pentru demo
            if len(resolved_alerts) < 3:
                resolved_alerts = (
                    db.query(Alert).filter(Alert.bank_account_id.isnot(None)).limit(3).all()
                )

            demo_statuses = [
                (NotificationStatus.SENT, datetime.utcnow() - timedelta(hours=2)),
                (NotificationStatus.PENDING, None),
                (NotificationStatus.FAILED, None),
            ]
            notifications = []
            for alert, (status_val, sent_at) in zip(resolved_alerts, demo_statuses):
                notifications.append(Notification(
                    bank_account_id=alert.bank_account_id,
                    alert_id=alert.id,
                    message=f"Alerta de securitate #{alert.id} asociată contului dvs. a fost rezolvată.",
                    status=status_val,
                    sent_at=sent_at,
                ))
            if notifications:
                db.add_all(notifications)
                db.commit()
                print(f"✓ {len(notifications)} demo notifications seeded")

    finally:
        db.close()


if __name__ == "__main__":
    seed()
