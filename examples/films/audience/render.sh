#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
root=${1:?usage: render.sh ABS_BUILD_DIR voice|align|stills|draft|master|finish [role ...]}
phase=${2:?missing phase}
shift 2
[[ $root == /* && $root != /tmp/* ]] || exit 2
helpers=${MAKE_VIDEO:-$HOME/ai-society/softwareco/contrib/.pi/skills/make-video}/scripts
py=${ALIGN_PYTHON:-$HOME/ai-society/teachingco/owned/erklaerfilm/.venv/bin/python}
if (( !$# )); then set -- developer maintainer lead builder; fi
for film in "$@"; do
  case $film in developer|maintainer|lead|builder) ;; *) exit 2;; esac
done
case $phase in
  voice) exec python3 voice.py "$root" "$helpers" ;;
  align)
    export HF_HOME=${HF_HOME:-/data/models/hf-cache} HF_HUB_OFFLINE=1
    exec "$py" align.py "$root" "$helpers" "$@" ;;
esac
for film in "$@"; do
  out=$root/$film
  duration=$(jq -er .duration_s "$out/timing.json")
  shots=$(jq -r '[.segments[] | ((.end_s-1.42)*100 | round)/100] | join(",")' "$out/timing.json")
  # Split on whole 100 ms blocks too: the concat muxer rounds each clip to ms.
  frames=$(jq -er .total_frames "$out/timing.json")
  workers=${WORKERS:-12}
  [[ $workers =~ ^[1-9][0-9]?$ ]] && ((frames % 3 == 0)) || exit 2
  while (( workers > 1 && ((frames + workers - 1) / workers) % 3 )); do ((workers-=1)); done
  cap=(node "$helpers/capture.mjs" "$out/stage.html" --duration "$duration" --workers "$workers")

  if [[ $phase != finish ]]; then cp stage.html stage.js stories.js "$out/"; fi
  case $phase in
    stills) "${cap[@]}" --out "$out/view.mp4" --size 960x540 --fps 30 --stills "$shots" ;;
    draft) "${cap[@]}" --out "$out/draft.mp4" --size 640x360 --fps 10 ;;
    master) "${cap[@]}" --out "$out/silent.mp4" --size 1920x1080 --fps 30 ;;
    finish)
      [[ ! -e $out/$film.mp4 && ! -e $out/report.json ]] || exit 2
      python3 sounds.py "$out"
      python3 "$helpers/finish.py" --video "$out/silent.mp4" --voice "$out/voice.wav" \
        --music "$out/notes.wav" --music-db -11 --sheet 12 \
        --ai-disclosure 'AI-generated animation and synthetic English narration | Free at Fifty' \
        --out "$out/$film.mp4" | tee "$out/report.json" ;;
    *) exit 2 ;;
  esac
done
