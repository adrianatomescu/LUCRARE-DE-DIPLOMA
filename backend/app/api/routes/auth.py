from datetime import datetime, timedelta
import base64
import hashlib
import hmac
import io
import secrets
from urllib.parse import quote
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.user import User
from app.models.alert import Alert, AlertType, Severity, SourceIPReputation, AffectedAsset
from app.models.login_challenge import LoginChallenge
from app.core.security import (
    create_access_token, decode_token, decrypt_totp_secret, encrypt_totp_secret,
    generate_totp_secret, verify_password, verify_totp_code,
)
from app.schemas.user import LoginChallengeResponse, LoginRequest, Token, TwoFactorVerifyRequest, UserResponse
from app.api.deps import get_current_user, oauth2_scheme
from app.core.redis_client import get_redis_client
from app.core.config import settings

router = APIRouter(prefix="/auth", tags=["auth"])

MAX_LOGIN_ATTEMPTS = 5
LOGIN_WINDOW_SECONDS = 60
MAX_2FA_ATTEMPTS = 5


def _hash_challenge(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _hash_code(challenge_token: str, code: str) -> str:
    payload = f"{challenge_token}:{code}".encode()
    return hmac.new(settings.SECRET_KEY.encode(), payload, hashlib.sha256).hexdigest()


def _mask_email(email: str) -> str:
    local, domain = email.split("@", 1)
    visible = local[:2] if len(local) > 2 else local[:1]
    return f"{visible}{'*' * max(2, len(local) - len(visible))}@{domain}"


def _build_totp_uri(account_label: str, secret: str) -> str:
    issuer = "CoreShield"
    label = quote(f"{issuer}:{account_label}")
    return (
        f"otpauth://totp/{label}?secret={secret}&issuer={quote(issuer)}"
        "&algorithm=SHA1&digits=6&period=30"
    )


def _qr_data_url(payload: str):
    """Generează QR local; secretul nu este trimis unui serviciu extern."""
    try:
        import qrcode
        image = qrcode.make(payload)
        buffer = io.BytesIO()
        image.save(buffer, format="PNG")
        return f"data:image/png;base64,{base64.b64encode(buffer.getvalue()).decode()}"
    except ImportError:
        return None


async def _register_failed_login_alert(db: Session, client_ip: str):
    """Creează o alertă SOAR de tip failed_login când rate limit-ul e depășit."""
    alert = Alert(
        title=f"Rate limit autentificare depășit ({client_ip})",
        description=f"Au fost detectate peste {MAX_LOGIN_ATTEMPTS} încercări de login de pe IP-ul {client_ip} în {LOGIN_WINDOW_SECONDS}s.",
        alert_type=AlertType.failed_login,
        severity=Severity.high,
        source_ip=client_ip,
        source_ip_reputation=SourceIPReputation.suspicious,
        failed_attempts=MAX_LOGIN_ATTEMPTS + 1,
        affected_asset=AffectedAsset.authentication_server,
        hour_of_day=datetime.utcnow().hour,
        is_internal_ip=False,
        previous_alerts_count=0,
    )
    db.add(alert)
    db.commit()


@router.post("/login", response_model=LoginChallengeResponse)
async def login(credentials: LoginRequest, request: Request, db: Session = Depends(get_db)):
    # Rate limiting per IP (Redis)
    client_ip = request.client.host if request.client else "unknown"
    redis_client = get_redis_client()
    if redis_client is not None:
        try:
            key = f"login_attempts:{client_ip}"
            attempts = await redis_client.incr(key)
            if attempts == 1:
                await redis_client.expire(key, LOGIN_WINDOW_SECONDS)
            if attempts > MAX_LOGIN_ATTEMPTS:
                await _register_failed_login_alert(db, client_ip)
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Prea multe încercări de autentificare. Reîncercați mai târziu.",
                )
        except HTTPException:
            raise
        except Exception:
            pass  # Redis indisponibil — login funcționează fără rate limiting

    identifier = credentials.identifier.strip()
    user = db.query(User).filter(
        or_(User.username == identifier, User.email == identifier.lower())
    ).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Utilizatorul nu există.")
    if not verify_password(credentials.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Parola introdusă nu este corectă.")
    if user.role != credentials.role:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Rolul selectat nu corespunde acestui cont.")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Contul este inactiv.")

    # Login reușit → resetăm contorul de rate limiting
    if redis_client is not None:
        try:
            await redis_client.delete(f"login_attempts:{client_ip}")
        except Exception:
            pass

    # Invalidăm provocările anterioare încă neutilizate pentru acest utilizator.
    db.query(LoginChallenge).filter(
        LoginChallenge.user_id == user.id,
        LoginChallenge.is_used == False,  # noqa: E712
    ).update({"is_used": True})

    challenge_token = secrets.token_urlsafe(32)
    expires_at = datetime.utcnow() + timedelta(minutes=settings.TWO_FACTOR_EXPIRE_MINUTES)
    setup_required = not user.totp_enabled
    try:
        secret = decrypt_totp_secret(user.totp_secret) if user.totp_secret else None
    except Exception:
        secret = None
        setup_required = True
    if not secret:
        secret = generate_totp_secret()
        user.totp_secret = encrypt_totp_secret(secret)
        user.totp_enabled = False
        setup_required = True

    challenge = LoginChallenge(
        user_id=user.id,
        challenge_hash=_hash_challenge(challenge_token),
        code_hash="TOTP",
        expires_at=expires_at,
    )
    db.add(challenge)
    db.commit()
    destination_email = user.two_factor_email or user.email
    uri = _build_totp_uri(f"{user.username} ({user.role.value})", secret)

    return LoginChallengeResponse(
        challenge_token=challenge_token,
        masked_email=_mask_email(destination_email),
        expires_in_seconds=settings.TWO_FACTOR_EXPIRE_MINUTES * 60,
        delivery_status="AUTHENTICATOR",
        method="authenticator",
        setup_required=setup_required,
        qr_code_data_url=_qr_data_url(uri) if setup_required else None,
        manual_key=secret if setup_required else None,
    )


@router.post("/verify-2fa", response_model=Token)
def verify_two_factor(data: TwoFactorVerifyRequest, db: Session = Depends(get_db)):
    challenge = db.query(LoginChallenge).filter(
        LoginChallenge.challenge_hash == _hash_challenge(data.challenge_token)
    ).first()
    if not challenge or challenge.is_used:
        raise HTTPException(status_code=401, detail="Sesiunea 2FA nu este validă sau a fost deja utilizată.")
    if challenge.expires_at < datetime.utcnow():
        challenge.is_used = True
        db.commit()
        raise HTTPException(status_code=401, detail="Codul 2FA a expirat. Reia autentificarea.")
    if challenge.attempts >= MAX_2FA_ATTEMPTS:
        challenge.is_used = True
        db.commit()
        raise HTTPException(status_code=429, detail="Prea multe coduri incorecte. Reia autentificarea.")

    user = db.query(User).filter(User.id == challenge.user_id, User.is_active == True).first()  # noqa: E712
    if not user:
        raise HTTPException(status_code=401, detail="Utilizatorul nu mai este activ.")

    if challenge.code_hash == "TOTP":
        try:
            valid_code = bool(user.totp_secret) and verify_totp_code(
                decrypt_totp_secret(user.totp_secret), data.code
            )
        except Exception:
            valid_code = False
    else:
        expected = _hash_code(data.challenge_token, data.code)
        valid_code = hmac.compare_digest(challenge.code_hash, expected)

    if not valid_code:
        challenge.attempts += 1
        db.commit()
        raise HTTPException(status_code=401, detail="Codul din Authenticator este incorect.")

    challenge.is_used = True
    if challenge.code_hash == "TOTP" and not user.totp_enabled:
        user.totp_enabled = True
    db.commit()
    token = create_access_token({"sub": str(user.id), "role": user.role.value})
    return Token(access_token=token, token_type="bearer", user=UserResponse.model_validate(user))


@router.post("/logout")
async def logout(token: str = Depends(oauth2_scheme)):
    """Logout securizat: adaugă tokenul în blacklist-ul Redis cu TTL = timpul
    rămas până la expirare."""
    redis_client = get_redis_client()
    payload = decode_token(token)
    if redis_client is not None and payload:
        try:
            exp = payload.get("exp")
            if exp:
                remaining = int(exp - datetime.utcnow().timestamp())
                if remaining > 0:
                    await redis_client.setex(f"blacklist:{token}", remaining, "1")
        except Exception:
            pass
    return {"detail": "Deconectare reușită."}


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user
