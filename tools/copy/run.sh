#!/bin/sh
# tools/copy/run.sh <drawing> <out.png> [coat2 families] [colours json]
set -e; d=$(dirname "$0"); W=$(python3 -c "from PIL import Image;print(Image.open('$1').size[0])"); H=$(python3 -c "from PIL import Image;print(Image.open('$1').size[1])")
python3 "$d/flow.py" "$1" "$d/strokes.json" "${3:-skin}" "${4:-{\}}"
(printf 'window.COPY='; cat "$d/strokes.json"; printf ';\n'; cat "$d/scene.js") > "$d/_gen.js"
node "$d/../kid/run.cjs" ../copy/_gen.js "$2" "{\"W\":$W,\"H\":$H}" | tail -1
python3 "$d/score.py" "$1" "$2"
