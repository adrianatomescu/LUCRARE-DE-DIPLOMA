"""Train Random Forest Classifier for alert risk level prediction.

Antrenează pe train.csv, ajustează/validează pe validation.csv, iar evaluarea
finală se face exclusiv pe test.csv.
"""
import os
import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix

CATEGORICAL_FEATURES = ["alert_type", "severity", "source_ip_reputation", "affected_asset"]
NUMERICAL_FEATURES = ["failed_attempts", "hour_of_day", "is_internal_ip", "previous_alerts_count"]
FEATURES = CATEGORICAL_FEATURES + NUMERICAL_FEATURES
TARGET = "risk_level"

DATA_DIR = "data"


def _ensure_data():
    """Generează split-ul dacă fișierele lipsesc."""
    needed = ["train.csv", "validation.csv", "test.csv"]
    if all(os.path.exists(os.path.join(DATA_DIR, f)) for f in needed):
        return
    print("Split files not found. Running generate_alert_dataset.py first...")
    import generate_alert_dataset
    df = generate_alert_dataset.generate_dataset(50000)
    generate_alert_dataset.split_and_save(df, DATA_DIR)


def train():
    _ensure_data()

    train_df = pd.read_csv(os.path.join(DATA_DIR, "train.csv"))
    val_df = pd.read_csv(os.path.join(DATA_DIR, "validation.csv"))
    test_df = pd.read_csv(os.path.join(DATA_DIR, "test.csv"))

    print(f"Train: {len(train_df)} | Validation: {len(val_df)} | Test: {len(test_df)}")
    print(f"\nTrain risk level distribution:\n{train_df[TARGET].value_counts()}\n")

    X_train, y_train = train_df[FEATURES], train_df[TARGET]
    X_val, y_val = val_df[FEATURES], val_df[TARGET]
    X_test, y_test = test_df[FEATURES], test_df[TARGET]

    preprocessor = ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL_FEATURES),
            ("num", "passthrough", NUMERICAL_FEATURES),
        ]
    )

    pipeline = Pipeline([
        ("preprocessor", preprocessor),
        ("classifier", RandomForestClassifier(
            n_estimators=100,
            random_state=42,
            class_weight="balanced",
        )),
    ])

    print("Training Random Forest Classifier...")
    pipeline.fit(X_train, y_train)

    acc_train = accuracy_score(y_train, pipeline.predict(X_train))
    acc_val = accuracy_score(y_val, pipeline.predict(X_val))
    y_test_pred = pipeline.predict(X_test)
    acc_test = accuracy_score(y_test, y_test_pred)

    print(f"\nAccuracy (train):      {acc_train:.4f}")
    print(f"Accuracy (validation): {acc_val:.4f}")
    print(f"Accuracy (test):       {acc_test:.4f}")
    print("\nClassification Report (test):")
    print(classification_report(y_test, y_test_pred))
    print("Confusion Matrix (test):")
    print(confusion_matrix(y_test, y_test_pred))

    os.makedirs("models", exist_ok=True)
    model_path = "models/random_forest_model.pkl"
    joblib.dump(pipeline, model_path)
    print(f"\nModel saved to: {model_path}")
    return pipeline


if __name__ == "__main__":
    train()
