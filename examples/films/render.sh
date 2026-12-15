#!/usr/bin/env bash
# Paper Circuits · set MAKE_VIDEO to the make-video skill root if installed elsewhere.
set -euo pipefail
cd "$(dirname "$0")"
id=${1:?usage: render.sh 9|8|7|6 stills|draft|master|finish ABS_OUTPUT_ROOT}
mode=${2:?missing mode}
root=${3:?provide an absolute build directory}
[[ $root == /* && $root != /tmp/* ]] || exit 2
skill=${MAKE_VIDEO:-$HOME/ai-society/softwareco/contrib/.pi/skills/make-video}/scripts
case $id in
  9) film=pinball; duration=36; shots=1,3,5.8,8.5,10,14,17.4,19,22.5,26,30,34 ;;
  8) film=optics; duration=24; shots=1,3,5.5,7,10,13,15,17,19,22 ;;
  7) film=press; duration=24; shots=1,3,5,7,10,13,15,17.7,19,22 ;;
  6) film=rail; duration=24; shots=1,3,5,7,10,13,15,17,19,22 ;;
  *) echo 'Expected 9, 8, 7 or 6.' >&2; exit 2 ;;
esac
out=$root/$film
mkdir -p "$out"
cap=(node "$skill/capture.mjs" "$film.html" --duration "$duration" --workers "${WORKERS:-8}")
case $mode in
  stills) "${cap[@]}" --out "$out/view.mp4" --size 960x540 --fps 30 --stills "$shots" ;;
  draft) "${cap[@]}" --out "$out/draft.mp4" --size 640x360 --fps 12 ;;
  master) "${cap[@]}" --out "$out/silent.mp4" --size 1920x1080 --fps 30 ;;
  finish)
    [[ ! -e $out/ts-quality-0.$id.0.mp4 ]] || exit 2
    python3 score.py "$id" "$out/score.wav"
    python3 "$skill/finish.py" --video "$out/silent.mp4" --voice "$out/score.wav" \
      --ai-disclosure 'AI-generated animation and original instrumental score' \
      --out "$out/ts-quality-0.$id.0.mp4" --sheet 16 | tee "$out/report.json" ;;
  *) echo 'Expected stills, draft, master or finish.' >&2; exit 2 ;;
esac
