#!/usr/bin/env bash
# Optional text critique with a vision model (secondary to native vision).
#   REF=reference.jpg SHOT=shots/v49.png bash tools/critique.sh
set -euo pipefail
: "${REF:?set REF}"
: "${SHOT:?set SHOT}"
PROMPT=${PROMPT:-"Compare these two images. Image 1 is the reference photograph; image 2 is a three.js render attempting to match it. Critique composition, lighting/colour balance and materials, then list the 5 highest-impact fixes. Be concrete."}
npx z-ai vision -p "$PROMPT" -i "$REF" -i "$SHOT"
