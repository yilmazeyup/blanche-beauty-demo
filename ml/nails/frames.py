"""Frames from the videos of a dataset (collect_hands.py: videos/ and credits.json) for labelling: a frame every
--every seconds, near-duplicates of a frame already taken from the same video left out, at most --max per video.

  python ml/nails/frames.py ml/nails/data/hands-commons [--every 1.5] [--max 24]

Writes <dataset>/frames/<video>__<milliseconds>.jpg (at most 1280 pixels on the long side) and frames.json, which names
each frame's video, so its credit is the video's. Video frames are what a phone's camera sees: motion blur, video
compression, ordinary rooms and light.
"""
import argparse
import json
import subprocess
from pathlib import Path

import cv2
import numpy as np

from common import dhash

NEAR = 6  # hash bits: frames closer than this to one already taken are the same view


def duration(file):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(file)],
                         capture_output=True, text=True)
    try:
        return float(out.stdout.strip())
    except ValueError:
        return 0.0


def grab(file, t):
    out = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t:.3f}', '-i', str(file), '-frames:v', '1', '-f', 'image2pipe',
                          '-vcodec', 'png', '-'], capture_output=True)
    if out.returncode or not out.stdout:
        return None
    return cv2.imdecode(np.frombuffer(out.stdout, np.uint8), cv2.IMREAD_COLOR)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('dataset')
    ap.add_argument('--every', type=float, default=1.5)
    ap.add_argument('--max', type=int, default=24)
    args = ap.parse_args()
    root = Path(args.dataset)
    (root / 'frames').mkdir(exist_ok=True)
    index_file = root / 'frames.json'
    index = json.loads(index_file.read_text()) if index_file.exists() else {}
    for video in sorted((root / 'videos').iterdir()):
        if video.suffix.lower() not in ('.webm', '.mp4', '.ogv', '.mov') or any(v['video'] == video.stem for v in index.values()):
            continue
        length = duration(video)
        if length <= 0:
            continue
        times = np.arange(min(0.5, length / 2), length, args.every)
        if len(times) > 3 * args.max:  # long videos: spread the frames over the whole of it
            times = np.linspace(0.5, length - 0.5, 3 * args.max)
        taken, hashes = 0, []
        for t in times:
            frame = grab(video, float(t))
            if frame is None or frame.std() < 8:  # black or blank
                continue
            h = dhash(cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY))
            if any(bin(h ^ o).count('1') < NEAR for o in hashes):
                continue
            hashes.append(h)
            scale = min(1.0, 1280 / max(frame.shape[:2]))
            if scale < 1:
                frame = cv2.resize(frame, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
            name = f'{video.stem}__{int(t * 1000):07d}'
            cv2.imwrite(str(root / 'frames' / f'{name}.jpg'), frame, [cv2.IMWRITE_JPEG_QUALITY, 93])
            index[name] = {'video': video.stem, 'ms': int(t * 1000)}
            taken += 1
            if taken >= args.max:
                break
        print(f'{video.stem}: {taken} frames of {length:.0f} s', flush=True)
        index_file.write_text(json.dumps(index, indent=1))
    print(f'{len(index)} frames → {root / "frames"}')


if __name__ == '__main__':
    main()
