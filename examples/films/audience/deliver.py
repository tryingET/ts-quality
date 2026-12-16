"""Collect a finished set locally. No upload, autoplay or replacement of an existing set."""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
NAMES = {
    'developer': '01-ai-developers',
    'maintainer': '02-typescript-maintainers',
    'lead': '03-engineering-leads',
    'builder': '04-vibe-coders',
}


def check_audio(file):
    probe = subprocess.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries',
        'stream=codec_name,time_base:packet=pts', '-of', 'json', file,
    ])
    info = json.loads(probe)
    audio, = info['streams']
    pts = [p['pts'] for p in info['packets']]
    if audio['codec_name'] != 'aac' or audio['time_base'] != '1/48000' or len(pts) < 2:
        raise ValueError(f'Expected AAC at 48 kHz: {file}')
    for a, b in zip(pts, pts[1:]):
        if b - a != 1024:
            raise ValueError(f'AAC timestamp jump at {a / 48000:.3f}s: {file}')


def collect(root, dest):

    stories = json.loads((HERE / 'stories.json').read_text())
    audio = dest / 'Audio'
    checks = dest / 'Checks'
    for role in NAMES:
        check_audio(root / role / f'{role}.mp4')
    dest.mkdir()
    audio.mkdir()
    checks.mkdir()
    shutil.copyfile(HERE / 'Watch.html', dest / 'Watch.html')
    playlist = ['#EXTM3U']
    transcripts = []
    manifest = []
    sums = []
    for number, (role, stem) in enumerate(NAMES.items(), 1):
        folder = root / role
        report = json.loads((folder / 'report.json').read_text())
        if not report['ok'] or not all(report['checks'].values()):
            raise ValueError(f'Check the {role} render')
        segments = json.loads((folder / 'segments.json').read_text())['segments']
        if [s['caption'] for s in segments] != stories[role]:
            raise ValueError(f'Stale {role} narration')
        file = dest / f'{stem}.mp4'
        shutil.copyfile(folder / f'{role}.mp4', file)
        if report['size_bytes'] != file.stat().st_size:
            raise ValueError(f'Wrong {role} size')
        sums.append(f'{hashlib.sha256(file.read_bytes()).hexdigest()}  {file.name}')
        playlist.extend([f"#EXTINF:{report['duration_s']},{stem}", file.name])
        transcripts.append(stem + '\n' + '\n'.join(stories[role]))
        manifest.append(dict(pair=number, text=' '.join(stories[role]), category=stem[3:]))
        subprocess.run(['ffmpeg', '-v', 'error', '-n', '-i', file, '-vn', '-ac', '1',
                        '-ar', '24000', '-c:a', 'pcm_s16le', audio / f'{stem}.wav'], check=True)
        summary = {k: v for k, v in report.items() if k not in ('out', 'sheet', 'stills')}
        (checks / f'{stem}.json').write_text(json.dumps(summary, indent=2) + '\n')
        shutil.copyfile(folder / 'review' / 'sheet.png', checks / f'{stem}.png')
    (audio / 'manifest.json').write_text(json.dumps(dict(sentences=manifest), indent=2) + '\n')
    (dest / 'Play-all.m3u8').write_text('\n'.join(playlist) + '\n')
    (dest / 'Transcripts.txt').write_text('\n\n'.join(transcripts) + '\n')
    (dest / 'SHA256SUMS').write_text('\n'.join(sums) + '\n')


if __name__ == '__main__':
    collect(Path(sys.argv[1]), Path(sys.argv[2]))
