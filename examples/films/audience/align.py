"""Align measured local speech and expose independent recognition for checking each take."""
import json
from functools import lru_cache
from pathlib import Path
import sys

ROOT = Path(sys.argv[1])
sys.path.insert(0, sys.argv[2])
from align_words import WhisperModel, load_pcm16k, map_script_words


def phrases(words):
    # Prefer punctuation, avoid orphaning a short preposition, never leave a lone word.
    @lru_cache(None)
    def split(i):
        if i == len(words):
            return 0, []
        choices = [(10000, [])]
        for n in (3, 4, 5):
            if i + n > len(words):
                continue
            part = words[i:i + n]
            cost, rest = split(i + n)
            cost += abs(4 - n)
            cost += 6 * sum(w['text'].endswith(('.', '?', ',')) for w in part[:-1])
            if part[-1]['text'].endswith(('.', '?', ',')):
                cost -= 3
            if part[-1]['text'].lower() in {'at', 'to', 'a', 'the', 'of', 'ts', 'for', 'in', 'your'}:
                cost += 4
            choices.append((cost, [part, *rest]))
        return min(choices, key=lambda pair: pair[0])
    cost, chunks = split(0)
    if cost > 100 or sum(map(len, chunks)) != len(words):
        raise ValueError('Check phrase lengths')
    return chunks


def align(role):
    directory = ROOT / role
    cues = json.loads((directory / 'segments.json').read_text())['segments']
    timeline = json.loads((directory / 'timing.json').read_text())
    for seg, cue in zip(timeline['segments'], cues, strict=True):
        path = directory / cue['wav']
        transcript = path.with_suffix('.asr.json')
        if not transcript.is_file():
            recog, _ = engine.transcribe(load_pcm16k(path), language='en', word_timestamps=True,
                                         condition_on_previous_text=False, beam_size=3)
            raw = [(w.word.strip(), w.start, w.end) for row in recog for w in row.words]
            transcript.write_text(json.dumps(raw))
        raw = json.loads(transcript.read_text())
        if not raw:
            raise ValueError(f'No words for {path.name}')
        print(role, seg['id'], ' '.join(w[0] for w in raw), flush=True)
        # A spoken price is commonly decoded as one token (e.g. $50).
        spans = []
        for token, start, end in raw:
            script = cue['caption'].split()
            pos = len(spans) + 1
            if token.startswith('$') and pos < len(script) and script[pos].startswith('dollars'):
                spans.extend([(start, (start + end) / 2), ((start + end) / 2, end)])
            else:
                spans.append((start, end))
        words = map_script_words(cue['caption'].split(), spans,
                                 seg['speech_start_s'], seg['speech_end_s'])
        seg['phrases'] = phrases(words)
    timeline['role'] = role
    (directory / 'clock.js').write_text('window.film = ' + json.dumps(timeline) + ';\n')


engine = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8', cpu_threads=8,
                      local_files_only=True)
for name in sys.argv[3:]:
    align(name)
