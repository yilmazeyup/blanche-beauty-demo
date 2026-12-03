# The studio film that opens the website (site/website/video/): Blanche's own clips, 576 x 720 (4:5), 30 fps, no sound,
# joined with 0.6 s cross-fades. studio-1 = the studio (mirror, BIAB under the lamp), studio-3 = the named sets one after
# another, studio-reel = all of them for phones; studio-2 (the brow lamination) is used as it is. Prints where each
# caption starts (halfway through its cross-fade): site/website/js/pages/home.js (FILM, REEL) needs those numbers.
# Sources stay outside git: marketing/bronnen/hawin-drive-2026-12-03/ (Hawin's Drive) and marketing/bronnen/instagram-reels/
# (the studio's reels as cut on 3 Dec). Usage: python3 scripts/studiofilm.py [out-dir]   (needs ffmpeg and ffprobe)
import json, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'marketing/bronnen/hawin-drive-2026-12-03/nails')
V = os.path.join(ROOT, 'marketing/bronnen/instagram-reels')
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'site/website/video')
XF = 0.6
# clip: (file, start, length, centre of the 4:5 box as a share of the height (None: the file is 4:5 already), caption key)
CLIPS = {
  'mirror': (f'{V}/mirror.mp4', 0.0, 6.9, None, 'studio'),
  'mirror-short': (f'{V}/mirror.mp4', 0.0, 4.2, None, 'studio'),
  'brow': (f'{V}/brow.mp4', 0.0, 10.5, None, 'brow'),
  'brow-short': (f'{V}/brow.mp4', 1.0, 6.0, None, 'brow'),
  'lamp': (f'{D}/IMG_2406.mov', 0.0, 5.5, 0.45, 'studio'),
  'truered': (f'{D}/06e2a6988ef94d1eb9cc938c0f70fb31.mov', 0.0, 3.9, 0.5, 'look-red'),
  'cherry': (f'{D}/IMG_1118.mov', 0.0, 3.8, 0.5, 'look-cherry-french'),
  'molten': (f'{D}/IMG_1095.mov', 0.0, 4.8, 0.45, 'look-molten-chrome'),
  'classic': (f'{D}/IMG_5218.mov', 0.0, 4.9, 0.55, 'look-classic-french'),
  'sparkle': (f'{D}/IMG_1085.MOV', 1.0, 5.0, 0.45, 'look-sparkle'),
}
TILES = {
  'studio-1': ['mirror', 'lamp'],
  'studio-3': ['truered', 'cherry', 'molten', 'classic', 'sparkle'],
  'studio-reel': ['mirror-short', 'brow-short', 'truered', 'cherry', 'molten', 'classic', 'sparkle', 'lamp'],
}
def probe(f):
    r = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:stream_side_data=rotation', '-of', 'json', f], capture_output=True, text=True).stdout)
    s = r['streams'][0]
    w, h = s['width'], s['height']
    rot = next((int(d['rotation']) for d in s.get('side_data_list', []) if 'rotation' in d), 0)
    return (h, w) if abs(rot) == 90 else (w, h)
plan = {}
for tile, names in TILES.items():
    args, filters, lens = ['ffmpeg', '-y', '-v', 'error'], [], []
    for i, n in enumerate(names):
        f, start, length, cy, _ = CLIPS[n]
        args += ['-ss', str(start), '-t', str(length), '-i', f]
        if cy is None:
            crop = 'scale=576:720'
        else:
            w, h = probe(f)
            bh = round(w * 5 / 4)
            y0 = max(0, min(h - bh, round(cy * h - bh / 2)))
            crop = f'crop={w}:{bh}:0:{y0},scale=576:720:flags=lanczos'
        filters.append(f'[{i}:v]{crop},fps=30,format=yuv420p,setsar=1,settb=AVTB,setpts=PTS-STARTPTS[c{i}]')
        lens.append(length)
    last, offset = 'c0', 0.0
    starts = [0.0]
    for i in range(1, len(names)):
        offset += lens[i - 1] - XF
        filters.append(f'[{last}][c{i}]xfade=transition=fade:duration={XF}:offset={offset:.3f}[x{i}]')
        last = f'x{i}'
        starts.append(round(offset + XF / 2, 2))
    total = sum(lens) - XF * (len(names) - 1)
    mp4 = f'{out}/{tile}.mp4'
    subprocess.run(args + ['-filter_complex', ';'.join(filters), '-map', f'[{last}]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4], check=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', '0.4', '-i', mp4, '-frames:v', '1', '-q:v', '4', f'{out}/{tile}.jpg'], check=True)
    plan[tile] = {'length': round(total, 2), 'parts': [[s, CLIPS[n][4]] for s, n in zip(starts, names)]}
print(json.dumps(plan, indent=1))
