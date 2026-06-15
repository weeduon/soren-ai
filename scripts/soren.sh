#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${SOREN_INSTALL_DIR:-/opt/soren-ai}"
cd "${APP_DIR}"

case "${1:-help}" in
  start)
    docker compose up -d
    ;;
  stop)
    docker compose down
    ;;
  restart)
    docker compose restart
    ;;
  logs)
    docker compose logs -f "${2:-}"
    ;;
  update)
    docker compose up -d --build
    ;;
  backup)
    mkdir -p backups
    docker compose exec -T postgres pg_dump -U "${POSTGRES_USER:-soren}" "${POSTGRES_DB:-soren_ai}" > "backups/soren-$(date +%Y%m%d-%H%M%S).sql"
    ;;
  *)
    echo "Usage: $0 {start|stop|restart|logs [service]|update|backup}"
    ;;
esac

