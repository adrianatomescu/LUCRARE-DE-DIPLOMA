#!/usr/bin/env bash
set -euo pipefail

APP_URL="http://localhost:3000"
MAX_WAIT_SECONDS=120

cd "$(dirname "$0")"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker nu este instalat sau nu este disponibil in PATH."
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Docker Desktop nu pare pornit. Porneste Docker Desktop si ruleaza din nou ./start.sh."
  exit 1
fi

echo "Pornesc serviciile CoreShield..."
docker compose up -d --build

echo "Astept frontendul la ${APP_URL}..."
for second in $(seq 1 "$MAX_WAIT_SECONDS"); do
  if curl -fsS "$APP_URL" >/dev/null 2>&1; then
    echo "Aplicatia este pornita: ${APP_URL}"

    if command -v open >/dev/null 2>&1; then
      open "$APP_URL"
    elif command -v xdg-open >/dev/null 2>&1; then
      xdg-open "$APP_URL" >/dev/null 2>&1 &
    else
      echo "Deschide manual in browser: ${APP_URL}"
    fi

    exit 0
  fi

  if [ "$second" -eq "$MAX_WAIT_SECONDS" ]; then
    break
  fi

  sleep 1
done

echo "Serviciile au fost pornite, dar frontendul nu a raspuns in ${MAX_WAIT_SECONDS} secunde."
echo "Verifica logurile cu: docker compose logs -f"
echo "URL frontend: ${APP_URL}"
exit 1
