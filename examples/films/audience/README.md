---
summary: "Free at Fifty: choose one of four narrated checkout stories, reproduce the test results or render the films."
read_when:
  - "Watching, checking or rendering an audience-specific ts-quality film"
type: "guide"
---

# Free at Fifty

A shop promises free shipping at $50 or more. The person writing code, the person deciding
whether to merge it and the person taking orders need different answers. Pick **one** film.
Open `Watch.html` **in the finished folder** or play the corresponding MP4 directly.
The films have English narration, visible word highlights and a short original jingle.
`Transcripts.txt` contains the words spoken, without the on-screen labels.

| Viewer | File | What to try next |
| --- | --- | --- |
| Developer using an AI agent | `01-ai-developers.mp4` | Ask for a test at exactly $50. Passing at $49 and $51 misses the difference between `>` and `>=`. |
| TypeScript maintainer | `02-typescript-maintainers.mp4` | Comment on the changed line. Ask for a test that would catch the old rule. |
| Engineering lead | `03-engineering-leads.mp4` | Find the function that missed out when only two sites were sampled. Decide whether to run again with a higher limit. |
| Vibe coder | `04-vibe-coders.mp4` | Try a $50 basket. Ask the builder to fix the $5 charge, add a test and check that it detects the old mistake in a test copy. |

These are illustrated examples, not terminal captures or claims about a customer's shop.
The $5 fee is fictional. The TypeScript example checks eligibility for free shipping, not
prices, a browser or a deployment. The agent and the pull request set the scene; ts-quality
does not contact an agent, post a comment or decide what your shop should charge.
For the original release shorts, see [Paper Circuits](../README.md).

## Reproduce the results

From the repo root, after installing dependencies, use Node 22.18+ with native TypeScript
support and a writable scratch directory outside `/tmp`:

```bash
: "${TMPDIR:?Choose a writable scratch directory}"
npm run build
node examples/films/audience/proof.mjs
```

[The example](proof.mjs) creates a disposable project and runs the built CLI four times.
It checks the actual `run.json` results and removes only its own temporary project.

1. A seven-line new-side hunk has six context lines and one modified line. With this diff,
   only line 2 is selected. Replacing `>=` with `>` there survives the $49 and $51 tests:
   both still pass. It is the temporary mistake that **survived**, not a failed build.
2. Add `assert.equal(freeShipping(50), true)`. The same mistake is now **killed**: the test
   rejects it. This demonstrates sensitivity to one change, not the absence of other bugs.
3. For the lead's story, select the **whole file** with tests for all three rules instead.
   There is one eligible site per function. With `mutations.maxSites: 2`, lines 2 and 5 are
   selected. `mutationSelection.excluded` records line 8 as `budget-sites`. Read that line
   against the source to identify `returnsAllowed`. A skipped site is not a passing test.
4. Raise the limit to 3. This time all three functions are sampled. These counts apply to
   this example only. See the [0.9 migration guide](../../../docs/releases/migrations/v0.9.0.md).

## Render locally

The audience and story order is fixed in [stories.json](stories.json). The workstation path
uses the `make-video` skill's helpers, Chromium, Node 22+, Python 3.11+ with NumPy, jq,
ffmpeg/ffprobe, Noto Sans and Adwaita Mono. The `voice` phase expects the local Ryan speech
service on port 1200 if a take isn't cached. The `align` phase uses a Python environment
with `faster-whisper` and an already cached `large-v3-turbo` checkpoint, offline. Override
`MAKE_VIDEO` (skill directory), `ALIGN_PYTHON` and `HF_HOME` as needed. No web assets.

From this directory, choose a new absolute scratch directory outside the repo and a new
output folder under an existing parent. Use the workspace heavy-job runner for renders.

```bash
: "${BUILD_ROOT:?Set a new absolute scratch path}"
: "${DELIVERY:?Set a new absolute output path}"
bash render.sh "$BUILD_ROOT" voice
bash render.sh "$BUILD_ROOT" align
bash render.sh "$BUILD_ROOT" stills
bash render.sh "$BUILD_ROOT" draft
# Inspect the stills, motion and recognized speech before proceeding.
bash render.sh "$BUILD_ROOT" master
bash render.sh "$BUILD_ROOT" finish
python3 deliver.py "$BUILD_ROOT" "$DELIVERY"
(cd "$DELIVERY" && sha256sum -c SHA256SUMS)
```

Keep the cached PCM takes and timings to reproduce a specific reading. Speech synthesis can
vary. Compare the recognition log with the script, especially prices. `stage.js` and
`stories.js` draw the picture from the measured clock; the captions show the script in
three-to-five-word groups. `sounds.py` synthesizes the jingle and transition notes.
The finish step mixes once, keeping the notes behind the voice. On this workstation, a
partial 100 ms block at the end of the mix could introduce a timestamp jump during the
last spoken sentence. `voice.py` adds zero to two silent frames at the very end. `render.sh`
chooses up to 12 workers (`WORKERS` is a ceiling) so each master clip spans a whole number
of 100 ms blocks. `deliver.py` rejects any AAC timestamp step other than 1024 samples at
48 kHz before creating the collection. Check `report.json`,
inspect `review/sheet.png`, and play the result with sound. Target: 1080p30, H.264 and
48 kHz AAC near −16 LUFS. Keep the AI disclosure visible and in both MP4 metadata fields.
`Audio/` contains listening copies of the final mixes. Keep all generated media outside Git.
