#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${SOREN_INSTALL_DIR:-/opt/soren-ai}"
SOURCE_DIR="${SOREN_SOURCE_DIR:-}"
REPO_URL="${SOREN_REPO_URL:-}"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Please run as root: sudo bash scripts/install-ubuntu.sh"
  exit 1
fi

echo "==> Installing Soren AI to ${APP_DIR}"
apt-get update
apt-get install -y ca-certificates curl git gnupg openssl rsync

if ! command -v docker >/dev/null 2>&1; then
  echo "==> Installing Docker Engine"
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  . /etc/os-release
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" > /etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi

if [[ -n "${REPO_URL}" ]]; then
  SOURCE_DIR="/tmp/soren-ai-source"
  rm -rf "${SOURCE_DIR}"
  git clone --depth 1 "${REPO_URL}" "${SOURCE_DIR}"
fi

if [[ -z "${SOURCE_DIR}" ]]; then
  SOURCE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
fi

mkdir -p "${APP_DIR}"
rsync -a --delete \
  --exclude '.git' \
  --exclude 'node_modules' \
  --exclude '.env' \
  "${SOURCE_DIR}/" "${APP_DIR}/"

cd "${APP_DIR}"

if [[ ! -f .env ]]; then
  cp .env.example .env
  DB_PASSWORD="$(openssl rand -base64 30 | tr -d '\n' | tr '/+' '_-')"
  JWT_SECRET="$(openssl rand -base64 48 | tr -d '\n' | tr '/+' '_-')"
  ADMIN_PASSWORD="$(openssl rand -base64 18 | tr -d '\n' | tr '/+' '_-')"
  QQ_SECRET="$(openssl rand -base64 24 | tr -d '\n' | tr '/+' '_-')"

  sed -i "s#change_this_database_password#${DB_PASSWORD}#g" .env
  sed -i "s#postgres://soren:change_this_database_password@postgres:5432/soren_ai#postgres://soren:${DB_PASSWORD}@postgres:5432/soren_ai#g" .env
  sed -i "s#change_this_to_a_long_random_string#${JWT_SECRET}#g" .env
  sed -i "s#change_this_admin_password#${ADMIN_PASSWORD}#g" .env
  sed -i "s#change_this_qq_secret#${QQ_SECRET}#g" .env

  echo
  echo "Generated initial credentials:"
  echo "  Admin email:    admin@soren.ai"
  echo "  Admin password: ${ADMIN_PASSWORD}"
  echo "  QQ secret:      ${QQ_SECRET}"
  echo
  echo "Edit ${APP_DIR}/.env to add OPENAI_API_KEY, GROK_API_KEY, or SILICONFLOW_API_KEY."
fi

echo "==> Building and starting services"
docker compose up -d --build

echo
echo "Soren AI is running."
echo "  Web / admin: http://YOUR_SERVER_IP:8080"
echo "  API health:  http://YOUR_SERVER_IP:4000/health"
echo
echo "Useful commands:"
echo "  cd ${APP_DIR} && docker compose logs -f"
echo "  cd ${APP_DIR} && docker compose restart"
echo "  cd ${APP_DIR} && docker compose down"
