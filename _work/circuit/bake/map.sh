#!/bin/sh
# One circuit from its fetched data to what data.mjs packs:  sh bake/map.sh cota [track|terrain|surface|things|planes]   (from that step on)
cd "$(dirname "$0")/.." || exit 1; export MAP=$1 PYTHONIOENCODING=utf8 OPENBLAS_NUM_THREADS=8; from=${2:-track}; go=0; O=out/$MAP
step() { [ "$from" = "$1" ] && go=1; [ $go = 1 ]; }
TUFTS=$(node -p "JSON.parse(require('fs').readFileSync('maps/$MAP.json')).tufts ?? 110000")
if step track; then py -3 bake/track.py || exit 1; fi
if step terrain; then py -3 bake/terrain.py && py -3 bake/edges.py && py -3 bake/line.py && py -3 tools/corners.py || exit 1; fi
if step surface; then py -3 bake/surface.py || exit 1; fi
if step things; then (py -3 bake/tufts.py $TUFTS & py -3 bake/world_dump.py > $O/things.txt & wait); node bake/world.mjs || exit 1; fi
if step planes; then py -3 bake/planes.py map || exit 1; fi
