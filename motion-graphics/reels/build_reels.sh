#!/usr/bin/env bash
# Renders every reel: HyperFrames graphics layer (1080x1920, 25 fps) + presenter circle -> ../Reel N - ....mp4
# Usage: reels/build_reels.sh [r1 r2 ...]      (run python3 tools/gen_reels.py first)
set -euo pipefail
cd "$(dirname "$0")"
SRC="../../Medicare Part D Changes for 2027_1080p.mp4"
NAMES=(r1 r2 r3 r4)
TITLES=("Reel 1 - Is Part D ending in 2027" "Reel 2 - 2 things your insurer cant change" "Reel 3 - Your insurer can drop your drug" "Reel 4 - Healthy Dont drop Part D")
LIST=("${@:-${NAMES[@]}}")
for k in "${LIST[@]}"; do
  idx=${k#r}; idx=$((idx-1))
  layer="$(mktemp -d)/layer.mp4"
  (cd "$k" && npx --yes hyperframes@0.9.39 render --fps 25 -q high -w 3 -o "$layer")
  python3 ../tools/composite_reel.py "$k" "$layer" "$SRC" "../../${TITLES[$idx]} (9x16).mp4"
done
