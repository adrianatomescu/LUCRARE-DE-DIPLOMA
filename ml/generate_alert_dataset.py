"""Generate synthetic alert dataset for CoreShield ML module.

Generează minimum 50.000 de înregistrări cu distribuție realistă pentru domeniul
bancar (~40% LOW, ~30% MEDIUM, ~20% HIGH, ~10% CRITICAL) și le împarte în
train / validation / test (70% / 15% / 15%), salvate în fișiere separate.
"""
import os
import random
import pandas as pd

random.seed(42)

ALERT_TYPES = [
    "failed_login", "malware_detection", "suspicious_ip", "data_exfiltration",
    "privilege_escalation", "port_scan", "policy_violation", "system_misconfiguration",
]
SEVERITIES = ["low", "medium", "high"]
REPUTATIONS = ["trusted", "unknown", "suspicious", "malicious"]
ASSETS = ["workstation", "server", "database", "authentication_server", "cloud_service", "firewall"]

RISK_LEVELS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
# Dezechilibru intenționat, realist pentru domeniul bancar
LEVEL_WEIGHTS = [40, 30, 20, 10]

RISK_SCORE_RANGES = {
    "LOW": (0, 30),
    "MEDIUM": (31, 60),
    "HIGH": (61, 80),
    "CRITICAL": (81, 100),
}

# Distribuții de feature condiționate de nivelul de risc (semnal învățabil pentru RF)
SEVERITY_BY_LEVEL = {
    "LOW":      [80, 18, 2],
    "MEDIUM":   [30, 55, 15],
    "HIGH":     [8, 42, 50],
    "CRITICAL": [2, 23, 75],
}
TYPE_BY_LEVEL = {
    "LOW":      {"port_scan": 25, "policy_violation": 25, "system_misconfiguration": 20,
                 "suspicious_ip": 15, "failed_login": 15},
    "MEDIUM":   {"failed_login": 25, "suspicious_ip": 25, "system_misconfiguration": 15,
                 "port_scan": 10, "policy_violation": 10, "malware_detection": 15},
    "HIGH":     {"malware_detection": 30, "privilege_escalation": 25, "failed_login": 15,
                 "suspicious_ip": 10, "data_exfiltration": 20},
    "CRITICAL": {"data_exfiltration": 40, "privilege_escalation": 30, "malware_detection": 25,
                 "failed_login": 5},
}
REPUTATION_BY_LEVEL = {
    "LOW":      [55, 35, 8, 2],
    "MEDIUM":   [25, 45, 22, 8],
    "HIGH":     [8, 30, 37, 25],
    "CRITICAL": [2, 13, 35, 50],
}
ASSET_BY_LEVEL = {
    "LOW":      {"workstation": 45, "cloud_service": 20, "firewall": 15, "server": 12,
                 "authentication_server": 5, "database": 3},
    "MEDIUM":   {"workstation": 25, "server": 22, "cloud_service": 18, "firewall": 15,
                 "authentication_server": 12, "database": 8},
    "HIGH":     {"server": 25, "database": 22, "authentication_server": 22, "firewall": 13,
                 "cloud_service": 10, "workstation": 8},
    "CRITICAL": {"database": 38, "authentication_server": 32, "server": 18, "firewall": 7,
                 "cloud_service": 3, "workstation": 2},
}


def _weighted_choice(weight_map: dict):
    keys = list(weight_map.keys())
    weights = list(weight_map.values())
    return random.choices(keys, weights=weights)[0]


def _failed_attempts(level: str, alert_type: str) -> int:
    if alert_type != "failed_login":
        return 0
    ranges = {"LOW": (1, 4), "MEDIUM": (3, 10), "HIGH": (8, 20), "CRITICAL": (15, 50)}
    lo, hi = ranges[level]
    return random.randint(lo, hi)


def _hour_of_day(level: str) -> int:
    # Niveluri mai mari → mai probabil în afara orelor de program
    off_hours_prob = {"LOW": 0.2, "MEDIUM": 0.35, "HIGH": 0.55, "CRITICAL": 0.75}[level]
    if random.random() < off_hours_prob:
        return random.choice(list(range(0, 7)) + list(range(20, 24)))
    return random.randint(7, 19)


def _is_internal(level: str) -> int:
    internal_prob = {"LOW": 0.7, "MEDIUM": 0.5, "HIGH": 0.3, "CRITICAL": 0.15}[level]
    return 1 if random.random() < internal_prob else 0


def _previous_alerts(level: str) -> int:
    ranges = {"LOW": (0, 3), "MEDIUM": (1, 7), "HIGH": (4, 12), "CRITICAL": (7, 20)}
    lo, hi = ranges[level]
    return random.randint(lo, hi)


def generate_dataset(n=50000) -> pd.DataFrame:
    records = []
    for i in range(n):
        level = random.choices(RISK_LEVELS, weights=LEVEL_WEIGHTS)[0]

        severity = random.choices(SEVERITIES, weights=SEVERITY_BY_LEVEL[level])[0]
        alert_type = _weighted_choice(TYPE_BY_LEVEL[level])
        reputation = random.choices(REPUTATIONS, weights=REPUTATION_BY_LEVEL[level])[0]
        affected_asset = _weighted_choice(ASSET_BY_LEVEL[level])
        failed_attempts = _failed_attempts(level, alert_type)
        hour_of_day = _hour_of_day(level)
        is_internal_ip = _is_internal(level)
        previous_alerts_count = _previous_alerts(level)

        lo, hi = RISK_SCORE_RANGES[level]
        risk_score = round(random.uniform(lo, hi), 2)
        source_ip = f"{random.randint(10,203)}.{random.randint(0,255)}.{random.randint(0,255)}.{random.randint(1,254)}"

        records.append({
            "alert_id": i + 1,
            "title": f"{alert_type.replace('_', ' ').title()} - {affected_asset}",
            "alert_type": alert_type,
            "severity": severity,
            "source_ip": source_ip,
            "source_ip_reputation": reputation,
            "failed_attempts": failed_attempts,
            "affected_asset": affected_asset,
            "hour_of_day": hour_of_day,
            "is_internal_ip": is_internal_ip,
            "previous_alerts_count": previous_alerts_count,
            "risk_score": risk_score,
            "risk_level": level,
        })

    return pd.DataFrame(records)


def split_and_save(df: pd.DataFrame, out_dir="data"):
    """Split stratificat 70/15/15 pe risk_level și salvare în fișiere separate."""
    os.makedirs(out_dir, exist_ok=True)
    train_parts, val_parts, test_parts = [], [], []

    for level, group in df.groupby("risk_level"):
        group = group.sample(frac=1.0, random_state=42).reset_index(drop=True)
        n = len(group)
        n_train = int(n * 0.70)
        n_val = int(n * 0.15)
        train_parts.append(group.iloc[:n_train])
        val_parts.append(group.iloc[n_train:n_train + n_val])
        test_parts.append(group.iloc[n_train + n_val:])

    def _concat(parts):
        return pd.concat(parts).sample(frac=1.0, random_state=42).reset_index(drop=True)

    train_df = _concat(train_parts)
    val_df = _concat(val_parts)
    test_df = _concat(test_parts)

    df.to_csv(os.path.join(out_dir, "alerts_dataset.csv"), index=False)
    train_df.to_csv(os.path.join(out_dir, "train.csv"), index=False)
    val_df.to_csv(os.path.join(out_dir, "validation.csv"), index=False)
    test_df.to_csv(os.path.join(out_dir, "test.csv"), index=False)

    return train_df, val_df, test_df


if __name__ == "__main__":
    df = generate_dataset(50000)
    train_df, val_df, test_df = split_and_save(df)
    print("Dataset generated successfully")
    print(f"Total records: {len(df)}")
    print(f"  train.csv:      {len(train_df)}")
    print(f"  validation.csv: {len(val_df)}")
    print(f"  test.csv:       {len(test_df)}")
    print("\nRisk level distribution (total):")
    print(df["risk_level"].value_counts())
    print("\nProcentual:")
    print((df["risk_level"].value_counts(normalize=True) * 100).round(1))
