# The studio film that opens the website, and the clips of the portfolio page (site/website/video/): Blanche's own
# clips, cut to 4:5, 30 fps, no sound.
#
# studio-film.mp4 (720 x 900) and studio-film-sm.mp4 (480 x 600, for phones) are one calm reel: one clip at a time,
# joined with slow cross-fades, from Hawin's own clips (her Drive, 3 and 8 Dec 2026) and the studio's brow reel. The
# film prints where each caption starts (halfway through its cross-fade): site/website/js/pages/home.js (FILM) needs
# those numbers. video/werk/*.mp4 (480 x 600) are her clips one by one, for the portfolio page (site/website/werk/),
# each with a poster.
#
# Sources stay outside git: marketing/bronnen/hawin-drive-2026-12-03/ and hawin-drive-2026-12-08/ (Hawin's Drive) and
# marketing/bronnen/instagram-reels/ (the studio's reels as cut on 3 Dec). Usage: python3 scripts/studiofilm.py [out-dir]
# (needs ffmpeg and ffprobe).
import json, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D3 = os.path.join(ROOT, 'marketing/bronnen/hawin-drive-2026-12-03/nails')
D8 = os.path.join(ROOT, 'marketing/bronnen/hawin-drive-2026-12-08/website')
V = os.path.join(ROOT, 'marketing/bronnen/instagram-reels')
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'site/website/video')
XF = 0.8
# clip: (file, start, length, centre of the 4:5 box as a share of the height (None: the file is 4:5 already), caption key)
# A caption key is a look id (data/content.json), a treatment id (data/catalog.json) or 'studio'.
CLIPS = {
  'lamp': (f'{D3}/IMG_2406.mov', 0.0, 4.2, 0.45, 'biab-nude'),
  'truered': (f'{D3}/06e2a6988ef94d1eb9cc938c0f70fb31.mov', 0.0, 3.9, 0.5, 'look-red'),
  'cherry': (f'{D3}/IMG_1118.mov', 0.0, 3.8, 0.5, 'look-cherry-french'),
  'face': (f'{D8}/Facetune41C7BEEE-C0C9-44C7-BCEC-876B5BB6FF6A 2.MOV', 0.0, 3.5, 0.42, 'lash-lift'),
  'colorpop': (f'{D3}/IMG_1985.mov', 0.0, 3.0, 0.5, 'look-colour-pop-french'),
  'classic': (f'{D3}/IMG_5218.mov', 0.0, 4.0, 0.55, 'look-classic-french'),
  'molten': (f'{D3}/IMG_1095.mov', 0.0, 4.0, 0.45, 'look-molten-chrome'),
  'brow': (f'{V}/brow.mp4', 1.0, 5.0, None, 'brow-lamination'),
  'sparkle': (f'{D3}/IMG_1085.MOV', 1.0, 4.0, 0.45, 'look-sparkle'),
  'strawberry': (f'{D3}/IMG_2144.mov', 0.0, 3.6, 0.5, 'look-strawberry-dots'),
  'graffiti': (f'{D3}/IMG_0870.mov', 2.0, 4.0, 0.5, 'look-graffiti-pastel'),
  'milky': (f'{D3}/IMG_3127.mov', 0.0, 2.5, 0.5, 'biab-nude'),
}
FILM = ['lamp', 'truered', 'cherry', 'face', 'colorpop', 'classic', 'molten', 'brow', 'sparkle', 'strawberry', 'graffiti', 'milky']
SIZES = {'studio-film': (720, 900, '29'), 'studio-film-sm': (480, 600, '29')}
# Her clips one by one for the portfolio: (file, start, length, centre of the 4:5 box).
WERK = {
  'truered': (CLIPS['truered'][0], 0.0, 3.9, 0.5),
  'cherry': (CLIPS['cherry'][0], 0.0, 3.8, 0.5),
  'face': (CLIPS['face'][0], 0.0, 3.5, 0.42),
  'colorpop': (CLIPS['colorpop'][0], 0.0, 3.0, 0.5),
  'classic': (CLIPS['classic'][0], 0.0, 4.9, 0.55),
  'molten': (CLIPS['molten'][0], 0.0, 4.8, 0.45),
  'sparkle': (CLIPS['sparkle'][0], 0.0, 6.0, 0.45),
  'sparkle-2': (f'{D3}/IMG_1082.MOV', 0.0, 3.6, 0.45),
  'strawberry': (CLIPS['strawberry'][0], 0.0, 4.7, 0.5),
  'graffiti': (CLIPS['graffiti'][0], 0.0, 6.0, 0.5),
  'lamp': (CLIPS['lamp'][0], 0.0, 5.4, 0.45),
  'milky': (CLIPS['milky'][0], 0.0, 2.5, 0.5),
}


def probe(f):
    r = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:stream_side_data=rotation', '-of', 'json', f], capture_output=True, text=True).stdout)
    s = r['streams'][0]
    w, h = s['width'], s['height']
    rot = next((int(d['rotation']) for d in s.get('side_data_list', []) if 'rotation' in d), 0)
    return (h, w) if abs(rot) == 90 else (w, h)


def box(f, cy, W, H):
    """The 4:5 crop around the clip's centre line, scaled to W x H."""
    if cy is None:
        return f'scale={W}:{H}:flags=lanczos'
    w, h = probe(f)
    bh = round(w * 5 / 4)
    if bh > h:  # wider than 4:5: cut the sides
        bw = round(h * 4 / 5)
        return f'crop={bw}:{h}:{(w - bw) // 2}:0,scale={W}:{H}:flags=lanczos'
    y0 = max(0, min(h - bh, round(cy * h - bh / 2)))
    return f'crop={w}:{bh}:0:{y0},scale={W}:{H}:flags=lanczos'


ENC = ['-an', '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
plan = {}
for name, (W, H, crf) in SIZES.items():
    args, filters, lens = ['ffmpeg', '-y', '-v', 'error'], [], []
    for i, n in enumerate(FILM):
        f, start, length, cy, _ = CLIPS[n]
        args += ['-ss', str(start), '-t', str(length), '-i', f]
        filters.append(f'[{i}:v]{box(f, cy, W, H)},fps=30,format=yuv420p,setsar=1,settb=AVTB,setpts=PTS-STARTPTS[c{i}]')
        lens.append(length)
    last, offset, starts = 'c0', 0.0, [0.0]
    for i in range(1, len(FILM)):
        offset += lens[i - 1] - XF
        filters.append(f'[{last}][c{i}]xfade=transition=fade:duration={XF}:offset={offset:.3f}[x{i}]')
        last = f'x{i}'
        starts.append(round(offset + XF / 2, 2))
    total = sum(lens) - XF * (len(FILM) - 1)
    mp4 = f'{out}/{name}.mp4'
    subprocess.run(args + ['-filter_complex', ';'.join(filters), '-map', f'[{last}]', '-crf', crf] + ENC + [mp4], check=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', '0.3', '-i', mp4, '-frames:v', '1', '-q:v', '3', f'{out}/{name}.jpg'], check=True)
    plan[name] = {'length': round(total, 2), 'parts': [[s, CLIPS[n][4]] for s, n in zip(starts, FILM)]}

os.makedirs(f'{out}/werk', exist_ok=True)
for name, (f, start, length, cy) in WERK.items():
    mp4 = f'{out}/werk/{name}.mp4'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', str(start), '-t', str(length), '-i', f, '-vf', f'{box(f, cy, 480, 600)},fps=30,format=yuv420p,setsar=1', '-crf', '29'] + ENC + [mp4], check=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', '0.2', '-i', mp4, '-frames:v', '1', '-q:v', '4', f'{out}/werk/{name}.jpg'], check=True)

print(json.dumps(plan, indent=1))
