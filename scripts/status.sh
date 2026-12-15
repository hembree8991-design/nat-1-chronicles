#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "=== GIT (last 5) ==="
git log -n 5 --oneline

echo "=== PENDING ROOT UPLOADS ==="
FOUND=0
for item in gemini_generated_image* Gemini_Generated_Image* bard cleric Druid fighter monk paladin Ranger rogue sorcerer warlock wizard; do
  if [ -e "$item" ]; then
    echo "  PENDING: $item"
    FOUND=1
  fi
done
if [ "$FOUND" -eq 0 ]; then
  echo "  (none — all processed raw assets live in raw_archive/)"
fi

echo "=== HANDOFF.md ==="
cat HANDOFF.md
