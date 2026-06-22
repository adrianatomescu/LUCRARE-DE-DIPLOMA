from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.orm import relationship
from app.db.database import Base


class BankAccount(Base):
    __tablename__ = "bank_accounts"

    id = Column(Integer, primary_key=True, index=True)
    account_number = Column(String(34), unique=True, nullable=False)  # ex: RO49AAAA1B31007593840000
    owner_name = Column(String(100), nullable=False)
    account_type = Column(String(20), nullable=False)  # checking / savings / credit
    risk_profile = Column(String(10), default="low")   # low / medium / high — influențează probabilitatea alertelor
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    alerts = relationship("Alert", back_populates="bank_account")
    notifications = relationship("Notification", back_populates="bank_account")
