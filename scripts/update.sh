#!/usr/bin/env bash
# Rebuilds and restarts every part after new files are unpacked.
# Usage, from anywhere:  bash /root/mobile-apps/mobile-builder/scripts/update.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -d ./mobile-builder/apps ]; then
  echo "Found a nested copy in $(pwd)/mobile-builder."
  echo "The zip was unpacked one folder too deep, so the running app was not updated."
  echo "Fix: cd $(dirname "$(pwd)") && unzip -o mobile-builder.zip && rm -rf $(pwd)/mobile-builder"
  exit 1
fi

want=$(grep -o '"version": *"[^"]*"' package.json | head -1 | cut -d'"' -f4)
echo "Updating to version $want"
docker compose up -d --build

# The Android build tools only exist for x86-64 Linux, so on ARM64 the worker runs emulated.
case "$(uname -m)" in
  arm64|aarch64) worker_files="-f docker-compose.yml -f docker-compose.arm64.yml"; echo "ARM64 host: the build worker runs as x86-64." ;;
  *) worker_files="" ;;
esac
# shellcheck disable=SC2086
docker compose $worker_files --profile build up -d --build worker
sleep 5
docker compose ps
echo
echo "Done. Open the panel, press Ctrl+F5, and check the version at the bottom of the sidebar: v$want"
