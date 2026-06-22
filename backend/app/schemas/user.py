from typing import Optional
import re
from pydantic import AliasChoices, BaseModel, EmailStr, Field, TypeAdapter, field_validator
from datetime import datetime
from app.models.user import UserRole


PUBLIC_EMAIL_DOMAIN = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,24}$", re.IGNORECASE)


def validate_public_email(value: str) -> str:
    email = str(TypeAdapter(EmailStr).validate_python(value)).strip().lower()
    domain = email.rsplit("@", 1)[1]
    if not PUBLIC_EMAIL_DOMAIN.fullmatch(domain):
        raise ValueError("Adresa trebuie să conțină un domeniu public valid, de exemplu nume@domeniu.ro")
    return email


class UserBase(BaseModel):
    username: str
    email: EmailStr
    two_factor_email: Optional[EmailStr] = None
    role: UserRole = UserRole.SECURITY_ANALYST

    @field_validator("email", "two_factor_email")
    @classmethod
    def validate_email_domain(cls, value: Optional[EmailStr]):
        return validate_public_email(str(value)) if value is not None else value


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    username: Optional[str] = None
    email: Optional[EmailStr] = None
    two_factor_email: Optional[EmailStr] = None
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None
    password: Optional[str] = None

    @field_validator("email", "two_factor_email")
    @classmethod
    def validate_email_domain(cls, value: Optional[EmailStr]):
        return validate_public_email(str(value)) if value is not None else value


class UserResponse(UserBase):
    id: int
    is_active: bool
    totp_enabled: bool = False
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


class LoginRequest(BaseModel):
    identifier: str = Field(validation_alias=AliasChoices("identifier", "username"))
    password: str
    role: UserRole

    @field_validator("identifier")
    @classmethod
    def validate_identifier(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Introdu username-ul sau adresa de email")
        if "@" in value:
            return validate_public_email(value)
        return value


class LoginChallengeResponse(BaseModel):
    requires_2fa: bool = True
    challenge_token: str
    masked_email: str
    expires_in_seconds: int
    delivery_status: str
    development_code: Optional[str] = None
    method: str = "authenticator"
    setup_required: bool = False
    qr_code_data_url: Optional[str] = None
    manual_key: Optional[str] = None


class TwoFactorVerifyRequest(BaseModel):
    challenge_token: str
    code: str = Field(pattern=r"^\d{6}$")
