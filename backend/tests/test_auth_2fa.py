import unittest

from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.database import Base, get_db
from app.main import app
from app.models.user import User, UserRole
from app.core.security import decrypt_totp_secret, generate_totp_code, get_password_hash
from app.schemas.user import UserCreate


class AuthenticationTwoFactorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        cls.Session = sessionmaker(bind=cls.engine, autoflush=False, autocommit=False)

        def override_db():
            db = cls.Session()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_db
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls):
        cls.client.close()
        app.dependency_overrides.clear()
        cls.engine.dispose()

    def setUp(self):
        Base.metadata.drop_all(self.engine)
        Base.metadata.create_all(self.engine)
        with self.Session() as db:
            db.add(User(
                username="analyst2fa",
                email="analyst2fa@example.com",
                hashed_password=get_password_hash("StrongPass123!"),
                role=UserRole.SECURITY_ANALYST,
            ))
            db.commit()

    def start_login(self, identifier="analyst2fa"):
        return self.client.post("/api/auth/login", json={
            "identifier": identifier,
            "password": "StrongPass123!",
            "role": "SECURITY_ANALYST",
        })

    def current_totp_code(self):
        with self.Session() as db:
            user = db.query(User).filter(User.username == "analyst2fa").one()
            return generate_totp_code(decrypt_totp_secret(user.totp_secret))

    def test_username_login_requires_2fa_before_token(self):
        started = self.start_login()
        self.assertEqual(started.status_code, 200)
        self.assertTrue(started.json()["requires_2fa"])
        self.assertNotIn("access_token", started.json())

        verified = self.client.post("/api/auth/verify-2fa", json={
            "challenge_token": started.json()["challenge_token"],
            "code": self.current_totp_code(),
        })
        self.assertEqual(verified.status_code, 200)
        self.assertIn("access_token", verified.json())

    def test_email_can_be_used_as_login_identifier(self):
        started = self.start_login("analyst2fa@example.com")
        self.assertEqual(started.status_code, 200)
        self.assertEqual(started.json()["masked_email"], "an********@example.com")

    def test_2fa_challenge_is_single_use(self):
        started = self.start_login()
        payload = {
            "challenge_token": started.json()["challenge_token"],
            "code": self.current_totp_code(),
        }
        first = self.client.post("/api/auth/verify-2fa", json=payload)
        second = self.client.post("/api/auth/verify-2fa", json=payload)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 401)

    def test_invalid_public_email_is_rejected(self):
        with self.assertRaises(ValidationError):
            UserCreate(
                username="invalid",
                email="invalid@localhost",
                password="StrongPass123!",
                role=UserRole.SECURITY_ANALYST,
            )


if __name__ == "__main__":
    unittest.main()
