"""Load trained model and classify a new alert."""
import os
import joblib
import pandas as pd

CATEGORICAL_FEATURES = ["alert_type", "severity", "source_ip_reputation", "affected_asset"]
NUMERICAL_FEATURES = ["failed_attempts", "hour_of_day", "is_internal_ip", "previous_alerts_count"]
FEATURES = CATEGORICAL_FEATURES + NUMERICAL_FEATURES

RISK_SCORE_RANGES = {
    "LOW": (0, 30),
    "MEDIUM": (31, 60),
    "HIGH": (61, 80),
    "CRITICAL": (81, 100),
}


def load_model(model_path="models/random_forest_model.pkl"):
    if not os.path.exists(model_path):
        raise FileNotFoundError(f"Model not found at {model_path}. Run train_model.py first.")
    return joblib.load(model_path)


def scale_risk_score(probability: float, risk_level: str) -> float:
    """Scale probability to the appropriate score range for the predicted risk level."""
    low, high = RISK_SCORE_RANGES[risk_level]
    return round(low + probability * (high - low), 1)


def apply_automation(risk_level: str, alert_type: str, source_ip_reputation: str):
    if risk_level == "LOW":
        return "UNASSIGNED", "Monitor alert and keep record", "NONE"
    elif risk_level == "MEDIUM":
        role = "SECURITY_ENGINEER" if alert_type == "system_misconfiguration" else "SECURITY_ANALYST"
        rec = "Review configuration" if alert_type == "system_misconfiguration" else "Assign to analyst for review"
        return role, rec, "NONE"
    elif risk_level == "HIGH":
        role = "SECURITY_ENGINEER" if alert_type == "system_misconfiguration" else "SECURITY_ANALYST"
        rec = "Review configuration" if alert_type == "system_misconfiguration" else "Investigate immediately"
        return role, rec, "CREATE_INVESTIGATION_TASK"
    else:  # CRITICAL
        if source_ip_reputation == "malicious":
            return "SECURITY_ANALYST", "Recommend IP block and urgent investigation", "SIMULATED_IP_BLOCK"
        return "SECURITY_ANALYST", "Escalate immediately and simulate containment", "SIMULATED_CONTAINMENT"


def predict(alert: dict, model=None) -> dict:
    if model is None:
        model = load_model()

    df = pd.DataFrame([{f: alert[f] for f in FEATURES}])
    risk_level = model.predict(df)[0]
    probabilities = model.predict_proba(df)[0]
    classes = model.classes_

    class_idx = list(classes).index(risk_level)
    probability = probabilities[class_idx]
    risk_score = scale_risk_score(probability, risk_level)

    assigned_role, recommended_action, automated_action = apply_automation(
        risk_level, alert["alert_type"], alert["source_ip_reputation"]
    )

    return {
        "risk_level": risk_level,
        "risk_score": risk_score,
        "assigned_role": assigned_role,
        "recommended_action": recommended_action,
        "automated_action": automated_action,
    }


if __name__ == "__main__":
    example = {
        "alert_type": "failed_login",
        "severity": "high",
        "source_ip_reputation": "malicious",
        "failed_attempts": 25,
        "affected_asset": "authentication_server",
        "hour_of_day": 2,
        "is_internal_ip": 0,
        "previous_alerts_count": 9,
    }
    result = predict(example)
    print("Prediction result:")
    for k, v in result.items():
        print(f"  {k}: {v}")
