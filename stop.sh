#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker nu este instalat sau nu este disponibil in PATH."
  exit 1
fi

echo "Opresc serviciile CoreShield..."
docker compose down

echo "Serviciile au fost oprite."
