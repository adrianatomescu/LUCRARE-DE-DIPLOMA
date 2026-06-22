import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.deps import get_current_user
from app.db.database import Base, get_db
from app.main import app
from app.models.alert import (
    AffectedAsset,
    Alert,
    AlertStatus,
    AlertType,
    Severity,
    SourceIPReputation,
)
from app.models.user import User, UserRole


class AlertWorkflowApiTests(unittest.TestCase):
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

        def override_user():
            db = cls.Session()
            try:
                return db.query(User).filter(User.id == cls.current_user_id).one()
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_user] = override_user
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
            self.admin = User(
                username="admin-test",
                email="admin-test@example.com",
                hashed_password="x",
                role=UserRole.ADMINISTRATOR,
            )
            self.analyst = User(
                username="analyst-test",
                email="analyst-test@example.com",
                hashed_password="x",
                role=UserRole.SECURITY_ANALYST,
            )
            self.other_analyst = User(
                username="analyst-other",
                email="analyst-other@example.com",
                hashed_password="x",
                role=UserRole.SECURITY_ANALYST,
            )
            self.engineer = User(
                username="engineer-test",
                email="engineer-test@example.com",
                hashed_password="x",
                role=UserRole.SECURITY_ENGINEER,
            )
            db.add_all([self.admin, self.analyst, self.other_analyst, self.engineer])
            db.flush()
            self.admin_id = self.admin.id
            self.analyst_id = self.analyst.id
            self.other_analyst_id = self.other_analyst.id
            self.engineer_id = self.engineer.id
            owned = self._alert(self.analyst_id, "Alertă atribuită")
            other = self._alert(self.other_analyst_id, "Alertă străină")
            db.add_all([owned, other])
            db.commit()
            self.owned_alert_id = owned.id
            self.other_alert_id = other.id
        self.current_user_id = self.analyst_id
        type(self).current_user_id = self.current_user_id

    @staticmethod
    def _alert(assigned_user_id: int, title: str) -> Alert:
        return Alert(
            title=title,
            alert_type=AlertType.failed_login,
            severity=Severity.high,
            source_ip="203.0.113.10",
            source_ip_reputation=SourceIPReputation.suspicious,
            affected_asset=AffectedAsset.authentication_server,
            assigned_role="SECURITY_ANALYST",
            assigned_user_id=assigned_user_id,
            status=AlertStatus.NEW,
        )

    def act_as(self, user_id: int):
        type(self).current_user_id = user_id

    def test_only_admin_can_create_alerts(self):
        payload = {
            "title": "Creată manual",
            "alert_type": "failed_login",
            "severity": "high",
            "source_ip_reputation": "unknown",
            "affected_asset": "server",
        }
        self.assertEqual(self.client.post("/api/alerts/", json=payload).status_code, 403)
        self.act_as(self.admin_id)
        self.assertEqual(self.client.post("/api/alerts/", json=payload).status_code, 201)

    def test_unseen_count_decreases_when_alert_is_opened(self):
        before = self.client.get("/api/alerts/unseen-count")
        self.assertEqual(before.status_code, 200)
        self.assertEqual(before.json(), {"unseen_count": 1})

        opened = self.client.get(f"/api/alerts/{self.owned_alert_id}")
        self.assertEqual(opened.status_code, 200)
        self.assertTrue(opened.json()["seen_by_analyst"])
        self.assertEqual(self.client.get("/api/alerts/unseen-count").json(), {"unseen_count": 0})

    def test_analyst_cannot_access_another_analysts_alert(self):
        response = self.client.get(f"/api/alerts/{self.other_alert_id}")
        self.assertEqual(response.status_code, 403)

    def test_workflow_requires_investigation_then_resolves(self):
        premature = self.client.post(
            f"/api/alerts/{self.owned_alert_id}/resolve-workflow",
            json={
                "action_taken": "IP blocat",
                "resolution_category": "TRUE_POSITIVE_RESOLVED",
                "resolution_notes": "Activitatea a fost oprită.",
            },
        )
        self.assertEqual(premature.status_code, 409)

        investigated = self.client.post(
            f"/api/alerts/{self.owned_alert_id}/investigate",
            json={"investigation_notes": "Am verificat logurile și sursa IP."},
        )
        self.assertEqual(investigated.status_code, 200)
        self.assertEqual(investigated.json()["status"], "IN_PROGRESS")

        resolved = self.client.post(
            f"/api/alerts/{self.owned_alert_id}/resolve-workflow",
            json={
                "action_taken": "IP blocat și sesiuni revocate",
                "resolution_category": "TRUE_POSITIVE_RESOLVED",
                "resolution_notes": "Nu mai există activitate suspectă.",
            },
        )
        self.assertEqual(resolved.status_code, 200)
        self.assertEqual(resolved.json()["status"], "RESOLVED")
        self.assertEqual(resolved.json()["action_taken"], "IP blocat și sesiuni revocate")

    def test_analyst_cannot_bypass_workflow_with_status_update(self):
        response = self.client.put(
            f"/api/alerts/{self.owned_alert_id}",
            json={"status": "RESOLVED"},
        )
        self.assertEqual(response.status_code, 403)

    def test_active_queue_and_history_are_separate(self):
        with self.Session() as db:
            resolved = self._alert(self.analyst_id, "Alertă rezolvată")
            resolved.status = AlertStatus.RESOLVED
            resolved.seen_by_analyst = True
            db.add(resolved)
            db.commit()

        active = self.client.get("/api/alerts/", params={"mine": True, "resolved": False})
        history = self.client.get("/api/alerts/", params={"mine": True, "resolved": True})
        self.assertEqual(active.status_code, 200)
        self.assertEqual(history.status_code, 200)
        self.assertTrue(all(item["status"] != "RESOLVED" for item in active.json()))
        self.assertTrue(all(item["status"] == "RESOLVED" for item in history.json()))

    def test_operational_action_is_executed_and_audited(self):
        self.client.post(
            f"/api/alerts/{self.owned_alert_id}/investigate",
            json={"investigation_notes": "Am confirmat sursa din logurile firewall."},
        )
        action = self.client.post(
            f"/api/alerts/{self.owned_alert_id}/actions",
            json={"action": "BLOCK_SOURCE_IP"},
        )
        self.assertEqual(action.status_code, 200)
        self.assertIn("IP sursă blocat", action.json()["action_taken"])
        self.assertEqual(action.json()["automated_action"], "SIMULATED_IP_BLOCK")
        self.assertTrue(any("Acțiune de răspuns executată" in item["action"] for item in action.json()["history"]))

    def test_resolution_is_persisted_and_visible_to_engineer(self):
        self.client.post(
            f"/api/alerts/{self.owned_alert_id}/investigate",
            json={"investigation_notes": "Investigare completă."},
        )
        resolved = self.client.post(
            f"/api/alerts/{self.owned_alert_id}/resolve-workflow",
            json={
                "action_taken": "Sursa a fost blocată.",
                "resolution_category": "TRUE_POSITIVE_RESOLVED",
                "resolution_notes": "Incident închis după verificare.",
            },
        )
        self.assertEqual(resolved.status_code, 200)

        self.act_as(self.engineer_id)
        history_list = self.client.get("/api/alerts/", params={"resolved": True})
        detail = self.client.get(f"/api/alerts/{self.owned_alert_id}/history")
        self.assertEqual(history_list.status_code, 200)
        self.assertIn(self.owned_alert_id, [item["id"] for item in history_list.json()])
        self.assertEqual(detail.status_code, 200)
        self.assertTrue(any("Alertă rezolvată" in item["action"] for item in detail.json()))

    def test_analyst_overview_uses_only_assigned_alerts(self):
        response = self.client.get("/api/dashboard/analyst-overview")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["total_assigned"], 1)
        self.assertEqual(response.json()["active"], 1)

    def test_engineer_can_run_technical_remediation_workflow(self):
        with self.Session() as db:
            technical_alert = self._alert(self.engineer_id, "Configurație vulnerabilă")
            technical_alert.assigned_role = "SECURITY_ENGINEER"
            db.add(technical_alert)
            db.commit()
            technical_alert_id = technical_alert.id

        self.act_as(self.engineer_id)
        investigated = self.client.post(
            f"/api/alerts/{technical_alert_id}/investigate",
            json={"investigation_notes": "Am verificat versiunea și configurația serviciului."},
        )
        action = self.client.post(
            f"/api/alerts/{technical_alert_id}/actions",
            json={"action": "PATCH_AFFECTED_ASSET"},
        )
        self.assertEqual(investigated.status_code, 200)
        self.assertEqual(action.status_code, 200)
        self.assertIn("Patch de securitate aplicat", action.json()["action_taken"])
        self.assertTrue(any("PATCH_AFFECTED_ASSET" in item["action"] for item in action.json()["history"]))


if __name__ == "__main__":
    unittest.main()
