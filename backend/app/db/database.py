"""Configurarea bazei de date.

Backend-ul încearcă să se conecteze la PostgreSQL (configurat prin DATABASE_URL).
Dacă Postgres nu este disponibil (ex. rulare locală fără Docker), cade automat
pe o bază SQLite locală, astfel încât aplicația să pornească indiferent dacă
Docker este pornit sau nu.
"""
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from app.core.config import settings

SQLITE_FALLBACK_URL = "sqlite:///./coreshield_local.db"


def _build_engine():
    url = settings.DATABASE_URL
    # Pentru Postgres adăugăm un timeout scurt ca fallback-ul să fie rapid
    connect_args = {}
    try:
        parsed = make_url(url)
        if parsed.drivername.startswith("postgresql"):
            connect_args = {"connect_timeout": 3}
    except Exception:
        parsed = None

    try:
        engine = create_engine(url, connect_args=connect_args)
        # Testăm conexiunea efectiv
        conn = engine.connect()
        conn.close()
        print(f"✓ Database connected ({make_url(url).drivername})")
        return engine
    except Exception as e:
        print(f"⚠ Could not connect to '{url}' ({e}). Falling back to SQLite.")
        engine = create_engine(SQLITE_FALLBACK_URL, connect_args={"check_same_thread": False})
        print(f"✓ Using local SQLite database: {SQLITE_FALLBACK_URL}")
        return engine


engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_alert_workflow_columns() -> None:
    """Completează schema instalațiilor existente, unde create_all nu adaugă coloane.

    Proiectul nu avea încă migrații Alembic funcționale. Operația este idempotentă
    și rulează atât pe PostgreSQL, cât și pe baza SQLite folosită local.
    """
    inspector = inspect(engine)
    if "alerts" not in inspector.get_table_names():
        return

    existing = {column["name"] for column in inspector.get_columns("alerts")}
    columns = {
        "seen_by_analyst": "BOOLEAN NOT NULL DEFAULT FALSE",
        "investigation_notes": "TEXT",
        "action_taken": "TEXT",
        "resolution_category": "VARCHAR(50)",
        "resolution_notes": "TEXT",
    }
    missing = [(name, sql_type) for name, sql_type in columns.items() if name not in existing]
    if not missing:
        return

    with engine.begin() as connection:
        for name, sql_type in missing:
            connection.execute(text(f"ALTER TABLE alerts ADD COLUMN {name} {sql_type}"))
    print(f"✓ Alert workflow schema updated ({len(missing)} columns)")


def ensure_two_factor_email_column() -> None:
    """Adaugă destinația 2FA ne-unică și aplică override-ul de demonstrație."""
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return
    existing = {column["name"] for column in inspector.get_columns("users")}
    with engine.begin() as connection:
        if "two_factor_email" not in existing:
            connection.execute(text("ALTER TABLE users ADD COLUMN two_factor_email VARCHAR(255)"))
        if "totp_secret" not in existing:
            connection.execute(text("ALTER TABLE users ADD COLUMN totp_secret TEXT"))
        if "totp_enabled" not in existing:
            connection.execute(text("ALTER TABLE users ADD COLUMN totp_enabled BOOLEAN NOT NULL DEFAULT FALSE"))
        if settings.TWO_FACTOR_OVERRIDE_EMAIL:
            connection.execute(
                text("UPDATE users SET two_factor_email = :email"),
                {"email": settings.TWO_FACTOR_OVERRIDE_EMAIL.strip().lower()},
            )
