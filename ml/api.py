"""FastAPI ML service exposing /predict endpoint."""
from contextlib import asynccontextmanager
from typing import Literal
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, validator
import joblib
import os
from predict import predict, load_model

VALID_ALERT_TYPES = [
    "failed_login", "malware_detection", "suspicious_ip", "data_exfiltration",
    "privilege_escalation", "port_scan", "policy_violation", "system_misconfiguration",
]
VALID_SEVERITIES = ["low", "medium", "high"]
VALID_REPUTATIONS = ["trusted", "unknown", "suspicious", "malicious"]
VALID_ASSETS = ["workstation", "server", "database", "authentication_server", "cloud_service", "firewall"]

_model = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _model
    model_path = "models/random_forest_model.pkl"
    if os.path.exists(model_path):
        _model = load_model(model_path)
        print("✓ Model loaded successfully")
    else:
        print("⚠ Model not found. Run train_model.py first.")
    yield


app = FastAPI(title="CoreShield ML API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class AlertInput(BaseModel):
    alert_type: str = Field(..., description="Type of alert")
    severity: str = Field(..., description="Severity: low, medium, high")
    source_ip_reputation: str = Field(..., description="IP reputation")
    failed_attempts: int = Field(..., ge=0)
    affected_asset: str = Field(..., description="Affected asset type")
    hour_of_day: int = Field(..., ge=0, le=23)
    is_internal_ip: int = Field(..., ge=0, le=1)
    previous_alerts_count: int = Field(..., ge=0)

    @validator("alert_type")
    def validate_alert_type(cls, v):
        if v not in VALID_ALERT_TYPES:
            raise ValueError(f"alert_type must be one of {VALID_ALERT_TYPES}")
        return v

    @validator("severity")
    def validate_severity(cls, v):
        if v not in VALID_SEVERITIES:
            raise ValueError(f"severity must be one of {VALID_SEVERITIES}")
        return v

    @validator("source_ip_reputation")
    def validate_reputation(cls, v):
        if v not in VALID_REPUTATIONS:
            raise ValueError(f"source_ip_reputation must be one of {VALID_REPUTATIONS}")
        return v

    @validator("affected_asset")
    def validate_asset(cls, v):
        if v not in VALID_ASSETS:
            raise ValueError(f"affected_asset must be one of {VALID_ASSETS}")
        return v


class PredictionOutput(BaseModel):
    risk_level: str
    risk_score: float
    assigned_role: str
    recommended_action: str
    automated_action: str


@app.post("/predict", response_model=PredictionOutput)
def predict_risk(alert: AlertInput):
    if _model is None:
        raise HTTPException(status_code=503, detail="ML model not loaded. Run train_model.py first.")
    try:
        result = predict(alert.model_dump(), model=_model)
        return PredictionOutput(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": _model is not None}


@app.get("/model-info")
def model_info():
    if _model is None:
        raise HTTPException(status_code=503, detail="ML model not loaded. Run train_model.py first.")

    clf = _model.named_steps["classifier"]
    features = ["alert_type", "severity", "source_ip_reputation", "affected_asset",
               "failed_attempts", "hour_of_day", "is_internal_ip", "previous_alerts_count"]

    info = {
        "model_type": type(clf).__name__,
        "n_estimators": getattr(clf, "n_estimators", None),
        "features": features,
        "classes": sorted(list(clf.classes_)),
    }

    # Acuratețe pe test/train dacă datele sunt disponibile
    try:
        import pandas as pd
        from sklearn.metrics import accuracy_score
        target = "risk_level"
        if os.path.exists("data/train.csv"):
            train_df = pd.read_csv("data/train.csv")
            info["training_accuracy"] = round(
                accuracy_score(train_df[target], _model.predict(train_df[features])), 4
            )
        if os.path.exists("data/test.csv"):
            test_df = pd.read_csv("data/test.csv")
            info["test_accuracy"] = round(
                accuracy_score(test_df[target], _model.predict(test_df[features])), 4
            )
    except Exception:
        pass

    return info
