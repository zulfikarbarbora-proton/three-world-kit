#!/usr/bin/env bash
# One-shot A/B: screenshot + (optional) compare sheet + metrics.
#   URL=http://localhost:3000/?shot=1 OUT=shots TAG=v12 REF=reference.jpg bash tools/ab.sh
set -euo pipefail
URL=${URL:-http://localhost:3000/?shot=1}
OUT=${OUT:-shots}
TAG=${TAG:-v$(date +%H%M%S)}
mkdir -p "$OUT"
node tools/shoot.mjs --url "$URL" --out "$OUT/$TAG.png" ${FAST:+--fast}
if [ -n "${REF:-}" ]; then
  python3 tools/compare.py --ref "$REF" --shot "$OUT/$TAG.png" --out "$OUT" --label "$TAG"
else
  echo "Set REF=/path/to/reference.jpg to also build the compare sheet + metrics."
fi
