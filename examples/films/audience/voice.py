"""Build local Ryan takes and measured timelines; keep the exact PCM for later replay."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import urllib.request
import wave

HERE = Path(__file__).resolve().parent
STORIES = json.loads((HERE / 'stories.json').read_text())


def speak(text, folder):
    body = json.dumps(dict(model='tts', voice='Ryan', input=text.replace('TS Quality', 'Tee Ess Quality'), response_format='wav')).encode()
    name = hashlib.sha256(body).hexdigest()[:20] + '.wav'
    path = folder / name
    if not path.exists():
        req = urllib.request.Request('http://127.0.0.1:1200/v1/audio/speech', body,
                                     {'Content-Type': 'application/json'})
        with urllib.request.urlopen(req, timeout=100) as response:
            data = response.read()
        with path.open('xb') as f:
            f.write(data)
    with wave.open(str(path)) as clip:
        length = clip.getnframes() / clip.getframerate()
        if clip.getparams()[:3] != (1, 2, 24000) or not 1 < length < 14:
            raise ValueError(f'Check narration: {path} ({length}s)')
    print(name, length, text, flush=True)
    return name


def pad_tail(folder):
    # The finish filter consumes 100 ms blocks. A short last block can move AAC
    # timestamps inside the last spoken sentence. Hold the final image instead.
    clock = folder / 'timing.json'
    data = json.loads(clock.read_text())
    extra = -data['total_frames'] % 3
    if not extra:
        return
    path = folder / 'voice.wav'
    with wave.open(str(path)) as clip:
        params = clip.getparams()
        pcm = clip.readframes(clip.getnframes())
    with wave.open(str(path), 'wb') as clip:
        clip.setparams(params)
        clip.writeframes(pcm + bytes(extra * 800 * 2))  # 24 kHz mono PCM16 at 30 fps
    data['total_frames'] += extra
    data['duration_s'] = data['total_frames'] / 30
    last = data['segments'][-1]
    last['end_frame'] = data['total_frames']
    last['frames'] += extra
    last['end_s'] = data['duration_s']
    clock.write_text(json.dumps(data, indent=2) + '\n')


def narrate(root, helpers):

    for role, lines in STORIES.items():
        folder = root / role
        folder.mkdir(parents=True, exist_ok=True)
        cues = [dict(id=str(i), caption=s, wav=speak(s, folder)) for i, s in enumerate(lines)]
        spec = folder / 'segments.json'
        spec.write_text(json.dumps(dict(fps=30, lead=0.25, tail=0.65, segments=cues), indent=2))
        subprocess.run([sys.executable, helpers / 'timeline.py', spec, folder, '--force'],
                       check=True, stdout=subprocess.DEVNULL)
        pad_tail(folder)


if __name__ == '__main__':
    narrate(Path(sys.argv[1]), Path(sys.argv[2]))
