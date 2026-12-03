#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "=== [1/5] Cek instalasi Docker ==="
if ! command -v docker >/dev/null 2>&1; then
  echo "Docker belum terpasang. Menginstal Docker..."
  sudo apt-get update
  sudo apt-get install -y ca-certificates curl
  curl -fsSL https://get.docker.com | sudo sh
fi

DOCKER_CMD="docker"
if ! docker info >/dev/null 2>&1; then
  DOCKER_CMD="sudo docker"
fi

echo "=== [2/5] Muat konfigurasi .env.prod ==="
source .env.prod

echo "=== [3/5] Matikan container sebelumnya (compose down) agar port bersih ==="
$DOCKER_CMD compose down --remove-orphans 2>/dev/null || true
$DOCKER_CMD compose -f docker-compose.prod.yml --env-file .env.prod down --remove-orphans 2>/dev/null || true

echo "=== [4/5] Build & jalankan container MauMakan (Caddy 80/443 + FE + BE + AI) ==="
$DOCKER_CMD compose -f docker-compose.prod.yml --env-file .env.prod up -d --build --force-recreate --remove-orphans

echo "=== [5/5] Menunggu backend, proxy Caddy, & model AI siap (maks 90 detik) ==="
for i in $(seq 1 30); do
  if STATUS=$(curl -fsS "http://127.0.0.1:80/api/health" 2>/dev/null); then
    echo "Health response via port 80: $STATUS"
    if echo "$STATUS" | grep -q '"model":"ready"'; then
      echo ""
      echo "DEPLOY BERHASIL!"
      echo "Web Utama (HTTPS) : https://${DOMAIN}"
      echo "Alternatif (HTTP) : http://${DOMAIN}"
      echo "Health API        : https://${DOMAIN}/api/health"
      exit 0
    fi
  fi
  sleep 3
done

echo "Log Caddy & Backend:"
$DOCKER_CMD compose -f docker-compose.prod.yml logs --tail=30 caddy be
