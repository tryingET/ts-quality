---
summary: "Paper Circuits: replay and render the ts-quality 0.9 launch and three earlier release films."
read_when:
  - "Watching, rebuilding or checking the four Paper Circuits animations"
type: "guide"
---

# Paper Circuits

Follow the yellow pinball through four machines. Each short tells one story from a release,
not its entire changelog. Start with the launch; for an upgrade, watch the earlier three
in ascending order and read the linked migration maps. All examples are illustrative, not
terminal recordings, measurements from a customer repo or new CLI output formats.

## Picture and sound

The films are AI-generated animations with original synthesized music and effects. There
is no dialogue. The titles, code and motion tell the story without the audio. The `html`
links open **silent** looping previews in a local browser. Use the finished MP4s for sound.

### 0.9.0 | [Pinball](pinball.html) | 36 seconds

- **0–8 s:** Seven lines appear on the new side of a diff. The six context lines fly out.
  The added or modified line stays in mutation scope.
- **8–12 s:** `n >= min` spins to `n > min`. With `n` and `min` both 5 the result flips.
  Would the tests notice?
- **12–20 s:** A separate whole-file example has three eligible top-level functions. With
  `maxSites: 2` only two bumpers light up. Read `mutationSelection.strata`, not just the
  score. Raise the cap if all three groups need a turn.
- **20–28 s:** An added line disagrees with source: `diff-source-mismatch`. A different
  diff has only deletions and no mutation results: `not-applicable`, not a score.
- **28–36 s:** Refresh the diff, run `npx ts-quality check` and start a fresh trend series.
  Install with `npm i -D ts-quality@0.9.0`. [0.9 migration map](../../docs/releases/migrations/v0.9.0.md)

### 0.8.0 | [Optics](optics.html) | 24 seconds

- **0–8 s:** A camera locks on one symbol. Its nested and neighboring functions are not
  part of that target. See `--mutation-targets`.
- **8–16 s:** `ts-quality mutations preview` shows the sites without running mutation
  commands or writing results. In the execution example, the timer runs out with one selected
  site still unrun. `mutationSelection.complete` is false.
- **16–24 s:** `ts-quality navigate` suggests next actions without executing them. Recheck
  with a new run ID. [0.8 migration map](../../docs/releases/migrations/v0.8.0.md)

### 0.7.0 | [The press](press.html) | 24 seconds

- **0–8 s:** A test witness gets a PASS stamp. Editing its source makes that evidence stale.
- **8–16 s:** `ts-quality witness refresh` reruns configured witnesses. A reserved run ID
  stays taken even if the check was interrupted.
- **16–24 s:** The press issues a new ticket. Use a fresh ID, for example
  `ts-quality check --run-id run-42` if unused. [0.7 migration map](../../docs/releases/migrations/v0.7.0.md)

### 0.6.0 | [The wrong branch](rail.html) | 24 seconds

- **0–8 s:** A test reaches a sibling workspace package via a link. Before the fix it could
  hit the unmutated original, making the mutant look like a survivor.
- **8–16 s:** The points switch. The train now reaches the mutated copy. Whether the test
  actually detects the mutation is a separate question.
- **16–24 s:** `ts-quality doctor` warns about changed source files outside `sourcePatterns`.
  Use Node 22 or newer and read the [license with rider](../../LICENSE).
  [0.6 migration map](../../docs/releases/migrations/v0.6.0.md)

## Rebuild

Use the `make-video` skill's Chromium capture and finish scripts. The workstation default
is in `render.sh`; elsewhere export `MAKE_VIDEO` pointing to the skill directory. Use
Node 22+, Chromium, ffmpeg/ffprobe, Python 3.11+ with NumPy, SciPy and Pillow, Noto Sans Black
and Adwaita Mono Bold. No npm dependencies or network assets are required for these scenes.
`ink.js` draws the shared character and wipes. Each scene is a function of `window.seek(t)`
with seconds as the clock. `score.py` generates 48 kHz stereo PCM at 120 BPM. Every four
seconds equals two bars. The finish step uses the full mix as its sole audio input.

Run from this directory. Use a new absolute build root outside the repo on a suitable
scratch volume. Use the workspace heavy-job runner for full renders. Replace `9` with
`8`, `7` or `6` for the other films. Inspect stills and draft before making the master.

```bash
: "${BUILD_ROOT:?Set BUILD_ROOT to a fresh absolute build directory}"
mkdir -p "$BUILD_ROOT"
export TMPDIR="$BUILD_ROOT"
bash render.sh 9 stills "$BUILD_ROOT"
bash render.sh 9 draft  "$BUILD_ROOT"
bash render.sh 9 master "$BUILD_ROOT"
bash render.sh 9 finish "$BUILD_ROOT"
```

Each film gets its own directory (`pinball`, `optics`, `press`, `rail`). Check
`report.json` for `ok: true` and inspect `review/sheet.png`. Play the resulting
`ts-quality-0.X.0.mp4` with sound. Check that the contacts, shutter, stamp or whistle land
on the animation beats. The target is 1920 × 1080 at 30 fps, H.264 with AAC, near −16 LUFS.
Keep the AI disclosure on screen and in the metadata. Generated media stays out of Git.
