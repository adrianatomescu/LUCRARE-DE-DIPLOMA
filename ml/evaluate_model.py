"""Generează graficele și metricile de evaluare pentru modelul antrenat.

Rulare: python evaluate_model.py  (după python train_model.py)
Toate rezultatele se salvează în folderul ml/evaluation/.
"""
import os
import joblib
import numpy as np
import pandas as pd
import matplotlib

matplotlib.use("Agg")  # backend non-interactiv
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import (
    accuracy_score, classification_report, confusion_matrix,
    precision_recall_fscore_support, roc_curve, auc, f1_score,
)
from sklearn.preprocessing import label_binarize
from sklearn.model_selection import learning_curve

CATEGORICAL_FEATURES = ["alert_type", "severity", "source_ip_reputation", "affected_asset"]
NUMERICAL_FEATURES = ["failed_attempts", "hour_of_day", "is_internal_ip", "previous_alerts_count"]
FEATURES = CATEGORICAL_FEATURES + NUMERICAL_FEATURES
TARGET = "risk_level"
CLASSES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]

DATA_DIR = "data"
EVAL_DIR = "evaluation"
MODEL_PATH = "models/random_forest_model.pkl"

# Paletă aliniată la tema dark a aplicației
sns.set_theme(style="darkgrid")
LEVEL_COLORS = {"LOW": "#10b981", "MEDIUM": "#f59e0b", "HIGH": "#f97316", "CRITICAL": "#ef4444"}


def _load():
    if not os.path.exists(MODEL_PATH):
        raise FileNotFoundError("Model not found. Run train_model.py first.")
    model = joblib.load(MODEL_PATH)
    train_df = pd.read_csv(os.path.join(DATA_DIR, "train.csv"))
    val_df = pd.read_csv(os.path.join(DATA_DIR, "validation.csv"))
    test_df = pd.read_csv(os.path.join(DATA_DIR, "test.csv"))
    return model, train_df, val_df, test_df


def plot_confusion_matrix(model, test_df):
    y_true = test_df[TARGET]
    y_pred = model.predict(test_df[FEATURES])
    cm = confusion_matrix(y_true, y_pred, labels=CLASSES)
    plt.figure(figsize=(7, 6))
    sns.heatmap(cm, annot=True, fmt="d", cmap="Purples", xticklabels=CLASSES, yticklabels=CLASSES)
    plt.title("Matrice de confuzie (set de test)")
    plt.ylabel("Etichetă reală")
    plt.xlabel("Etichetă prezisă")
    plt.tight_layout()
    plt.savefig(os.path.join(EVAL_DIR, "confusion_matrix.png"), dpi=120)
    plt.close()


def plot_feature_importance(model):
    clf = model.named_steps["classifier"]
    preprocessor = model.named_steps["preprocessor"]
    ohe = preprocessor.named_transformers_["cat"]
    cat_names = list(ohe.get_feature_names_out(CATEGORICAL_FEATURES))
    feature_names = cat_names + NUMERICAL_FEATURES
    importances = clf.feature_importances_

    # Agregăm importanța categoriilor one-hot înapoi la feature-ul original
    agg = {f: 0.0 for f in FEATURES}
    for name, imp in zip(feature_names, importances):
        base = name
        for f in CATEGORICAL_FEATURES:
            if name.startswith(f + "_"):
                base = f
                break
        agg[base] += imp

    items = sorted(agg.items(), key=lambda x: x[1], reverse=True)
    labels = [k for k, _ in items]
    values = [v for _, v in items]

    plt.figure(figsize=(8, 5))
    sns.barplot(x=values, y=labels, hue=labels, palette="viridis", legend=False)
    plt.title("Importanța feature-urilor (Random Forest)")
    plt.xlabel("Importanță agregată")
    plt.tight_layout()
    plt.savefig(os.path.join(EVAL_DIR, "feature_importance.png"), dpi=120)
    plt.close()


def plot_class_distribution(train_df, val_df, test_df):
    rows = []
    for name, d in [("train", train_df), ("validation", val_df), ("test", test_df)]:
        counts = d[TARGET].value_counts()
        for lvl in CLASSES:
            rows.append({"split": name, "risk_level": lvl, "count": int(counts.get(lvl, 0))})
    dist = pd.DataFrame(rows)

    plt.figure(figsize=(9, 5))
    sns.barplot(data=dist, x="risk_level", y="count", hue="split", order=CLASSES)
    plt.title("Distribuția claselor pe train / validation / test")
    plt.xlabel("Nivel de risc")
    plt.ylabel("Număr de exemple")
    plt.tight_layout()
    plt.savefig(os.path.join(EVAL_DIR, "class_distribution.png"), dpi=120)
    plt.close()


def plot_learning_curve(model, train_df, val_df):
    # Combinăm train+val și lăsăm learning_curve să facă CV intern
    combined = pd.concat([train_df, val_df]).reset_index(drop=True)
    X, y = combined[FEATURES], combined[TARGET]
    # Eșantionăm pentru viteză dacă setul e foarte mare
    if len(combined) > 12000:
        combined = combined.sample(12000, random_state=42)
        X, y = combined[FEATURES], combined[TARGET]

    train_sizes, train_scores, val_scores = learning_curve(
        model, X, y, cv=3, scoring="accuracy",
        train_sizes=np.linspace(0.1, 1.0, 6), n_jobs=-1,
    )
    train_mean = train_scores.mean(axis=1)
    val_mean = val_scores.mean(axis=1)

    plt.figure(figsize=(8, 5))
    plt.plot(train_sizes, train_mean, "o-", color="#7c3aed", label="Train accuracy")
    plt.plot(train_sizes, val_mean, "o-", color="#ec4899", label="Validation accuracy")
    plt.title("Learning curve")
    plt.xlabel("Număr de exemple de antrenare")
    plt.ylabel("Accuracy")
    plt.legend()
    plt.tight_layout()
    plt.savefig(os.path.join(EVAL_DIR, "learning_curve.png"), dpi=120)
    plt.close()


def plot_classification_report_chart(model, test_df):
    y_true = test_df[TARGET]
    y_pred = model.predict(test_df[FEATURES])
    precision, recall, f1, _ = precision_recall_fscore_support(y_true, y_pred, labels=CLASSES)

    x = np.arange(len(CLASSES))
    width = 0.25
    plt.figure(figsize=(9, 5))
    plt.bar(x - width, precision, width, label="Precision", color="#7c3aed")
    plt.bar(x, recall, width, label="Recall", color="#38bdf8")
    plt.bar(x + width, f1, width, label="F1-score", color="#ec4899")
    plt.xticks(x, CLASSES)
    plt.ylim(0, 1.05)
    plt.title("Precision / Recall / F1 per clasă (test)")
    plt.legend()
    plt.tight_layout()
    plt.savefig(os.path.join(EVAL_DIR, "classification_report_chart.png"), dpi=120)
    plt.close()


def plot_roc_curves(model, test_df):
    y_true = test_df[TARGET]
    y_bin = label_binarize(y_true, classes=CLASSES)
    y_proba = model.predict_proba(test_df[FEATURES])
    model_classes = list(model.named_steps["classifier"].classes_)

    plt.figure(figsize=(8, 6))
    for i, cls in enumerate(CLASSES):
        if cls not in model_classes:
            continue
        col_idx = model_classes.index(cls)
        fpr, tpr, _ = roc_curve(y_bin[:, i], y_proba[:, col_idx])
        roc_auc = auc(fpr, tpr)
        plt.plot(fpr, tpr, label=f"{cls} (AUC = {roc_auc:.3f})", color=LEVEL_COLORS[cls])

    plt.plot([0, 1], [0, 1], "k--", alpha=0.4)
    plt.xlabel("False Positive Rate")
    plt.ylabel("True Positive Rate")
    plt.title("Curbe ROC (one-vs-rest)")
    plt.legend(loc="lower right")
    plt.tight_layout()
    plt.savefig(os.path.join(EVAL_DIR, "roc_curves.png"), dpi=120)
    plt.close()


def write_report(model, train_df, val_df, test_df):
    acc_train = accuracy_score(train_df[TARGET], model.predict(train_df[FEATURES]))
    acc_val = accuracy_score(val_df[TARGET], model.predict(val_df[FEATURES]))
    y_test = test_df[TARGET]
    y_test_pred = model.predict(test_df[FEATURES])
    acc_test = accuracy_score(y_test, y_test_pred)
    macro_f1 = f1_score(y_test, y_test_pred, average="macro")
    report = classification_report(y_test, y_test_pred, labels=CLASSES)

    lines = [
        "CoreShield — Raport de evaluare model",
        "=" * 45,
        f"Accuracy (train):      {acc_train:.4f}",
        f"Accuracy (validation): {acc_val:.4f}",
        f"Accuracy (test):       {acc_test:.4f}",
        f"Macro F1 (test):       {macro_f1:.4f}",
        "",
        "Per-class metrics (test):",
        report,
    ]
    with open(os.path.join(EVAL_DIR, "evaluation_report.txt"), "w") as f:
        f.write("\n".join(lines))
    print("\n".join(lines))


def main():
    os.makedirs(EVAL_DIR, exist_ok=True)
    model, train_df, val_df, test_df = _load()

    print("Generating evaluation artifacts...")
    plot_confusion_matrix(model, test_df)
    plot_feature_importance(model)
    plot_class_distribution(train_df, val_df, test_df)
    plot_learning_curve(model, train_df, val_df)
    plot_classification_report_chart(model, test_df)
    plot_roc_curves(model, test_df)
    write_report(model, train_df, val_df, test_df)
    print(f"\n✓ Evaluation artifacts saved to {EVAL_DIR}/")


if __name__ == "__main__":
    main()
