"""An original short parcel jingle and quiet transition plucks, timed to measured speech."""
from pathlib import Path
import json
import sys
import wave

import numpy as np

root = Path(sys.argv[1])
clock = json.loads((root / 'timing.json').read_text())
rate = 48000
samples = np.zeros(round(clock['duration_s'] * rate))


def note(at, midi, level, length=0.56):
    start = round(at * rate)
    t = np.arange(min(round(length * rate), len(samples) - start)) / rate
    a = 2 * np.pi * 440 * 2 ** ((midi - 69) / 12) * t
    tone = np.sin(a) + 0.18 * np.sin(2.004 * a) + 0.08 * np.sin(3.008 * a)
    envelope = np.exp(-6 * t / length) * np.minimum(1, t / 0.008)
    samples[start:start + len(t)] += level * tone * envelope


for i, key in enumerate([62, 69, 71, 74]):
    note(0.03 + i * 0.115, key, 0.24)
for i, scene in enumerate(clock['segments'][1:]):
    note(scene['start_s'] + 0.038, [62, 66, 69, 64][i % 4], 0.17, 0.32)
for i, key in enumerate([71, 69, 66, 62]):
    note(clock['duration_s'] - 0.94 + i * 0.13, key, 0.25, 0.51)
with wave.open(str(root / 'notes.wav'), 'wb') as out:
    out.setparams((1, 2, rate, 0, 'NONE', 'NONE'))
    out.writeframes(np.rint(samples * 32767).astype('<i2').tobytes())
