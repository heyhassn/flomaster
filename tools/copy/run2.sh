#!/bin/sh
# tools/copy/run2.sh <drawing> <out.png> <colours json>   (uses strokes2.json made by strokes.py)
set -e; d=$(dirname "$0"); W=$(python3 -c "from PIL import Image;print(Image.open('$1').size[0])"); H=$(python3 -c "from PIL import Image;print(Image.open('$1').size[1])")
(printf 'window.COPY='; cat "$d/strokes2.json"; printf ';\nwindow.COLS=%s;\n' "$3"; cat "$d/scene2.js") > "$d/_gen.js"
node "$d/../kid/run.cjs" ../copy/_gen.js "$2" "{\"W\":$W,\"H\":$H,\"DPR\":${DPR:-2}}" | tail -1
python3 "$d/score.py" "$1" "$2"
