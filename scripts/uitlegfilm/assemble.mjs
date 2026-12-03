// Puts the explainer film together once the voice exists (free: ffmpeg only):
//   node assemble.mjs [--out <dir>]
// Reads the silent recording <work>/raw/blanche-uitleg.mp4 with its timeline (record.mjs) and the voice
// audio/blanche-uitleg.nl.mp3 with its character times (voice.mjs), and writes to <out> (default <work>/out):
//   blanche-uitleg.mp4    1920 × 1080, 30 fps, H.264 + AAC, fast start
//   blanche-uitleg.nl.vtt and .en.vtt   subtitles, one cue a sentence, timed to the voice
//   chapters.json         where each chapter of the help page starts
//   poster.jpg            the opening title
// Each scene is fitted to its words: a longer voice holds the last frame, a shorter one first loses the scene's quiet
// moments and only then plays a little faster. Scenes of one take follow each other directly; a new take (a new page)
// comes in with a short cross-fade.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { film } from './film.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const WORK = process.env.FILM_WORK ?? join(HERE, 'work');
const args = process.argv.slice(2);
const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(WORK, 'out');
// --audio <dir>: another voice, e.g. the free Mac test voice of test-voice.mjs, to check the timing before paying.
const AUDIO = args.includes('--audio') ? args[args.indexOf('--audio') + 1] : join(HERE, 'audio');
const LEAD = 0.7; // the picture starts this long before the voice
const TAIL = 2.2; // and stays this long after it
const XF = 0.5; // cross-fade between takes
const CREAM = '0xF6F0E7';
const KEEP = 0.6;

const scenes = film.scenes.map((s, i) => ({ ...s, n: i + 1, say: s.say ?? s.text }));
const N = scenes.length;
const tl = JSON.parse(readFileSync(join(WORK, 'raw', `${film.id}.timeline.json`), 'utf8'));
if (tl.scenes.length !== N) throw new Error(`the recording has ${tl.scenes.length} scenes, the film ${N}: record again`);
const audio = join(AUDIO, `${film.id}.nl.mp3`);
const align = JSON.parse(readFileSync(join(AUDIO, `${film.id}.nl.align.json`), 'utf8'));
const A = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', audio]).toString());

// ---------- 1. where each scene's words start and end in the voice ----------
const al = align.alignment;
const chars = al.characters.join('');
let from = 0;
const speech = scenes.map((s) => {
  const at = chars.indexOf(s.say, from);
  if (at < 0) throw new Error(`scene ${s.n}: its words are not in the voice; voice again after changing a text`);
  from = at + s.say.length;
  const start = (k) => al.character_start_times_seconds[at + k];
  const end = (k) => al.character_end_times_seconds[at + k];
  return { start: start(0), end: end(s.say.length - 1), at: start, to: end };
});
const bounds = [0];
for (let k = 1; k < N; k++) bounds.push((speech[k - 1].end + speech[k].start) / 2);
bounds.push(A);
const want = scenes.map((_, k) => bounds[k + 1] - bounds[k] + (k === 0 ? LEAD : 0) + (k === N - 1 ? TAIL : 0));
const sceneAt = want.map((_, k) => want.slice(0, k).reduce((a, b) => a + b, 0));
const total = want.reduce((a, b) => a + b, 0);

// ---------- 2. the picture, scene by scene, take by take ----------
const pieces = [];
const notes = [];
tl.scenes.forEach((sc, k) => {
  const D = want[k];
  const raw = sc.end - sc.start;
  const act = Math.min(raw, sc.actionEnd - sc.start + 0.4);
  if (D >= act) {
    const take = Math.min(raw, D);
    pieces.push({ a: sc.start, b: sc.start + take, speed: 1, pad: D - take, take: sc.take });
    return;
  }
  const end = sc.start + act;
  const cuttable = (sc.idle ?? []).map(([a, b]) => [Math.max(a + KEEP, sc.start), Math.min(b, end)]).filter(([a, b]) => b - a > 0.05);
  const room = cuttable.reduce((n, [a, b]) => n + (b - a), 0);
  const share = room > 0 ? Math.min(1, (act - D) / room) : 0;
  const cuts = cuttable.map(([a, b]) => [b - (b - a) * share, b]).filter(([a, b]) => b - a > 0.02);
  let t = sc.start;
  const keep = [];
  for (const [a, b] of cuts) {
    if (a > t) keep.push([t, a]);
    t = b;
  }
  if (end > t) keep.push([t, end]);
  const kept = keep.reduce((n, [a, b]) => n + (b - a), 0);
  const speed = kept > D ? kept / D : 1;
  if (speed > 1.01) notes.push(`scene ${k + 1} plays ${speed.toFixed(2)}x to fit the voice`);
  keep.forEach(([a, b], i) => pieces.push({ a, b, speed, pad: i === keep.length - 1 ? Math.max(0, D - kept / speed) : 0, take: sc.take }));
});
// The last piece of every take but the last holds a little longer: the cross-fade into the next take eats that.
const takes = [...new Set(pieces.map((p) => p.take))];
for (const tk of takes.slice(0, -1)) pieces.filter((p) => p.take === tk).at(-1).pad += XF;
const P = pieces.length;
const graph = [`[0:v]split=${P}${pieces.map((_, i) => `[r${i}]`).join('')}`];
pieces.forEach((p, i) => {
  let f = `[r${i}]trim=start=${p.a.toFixed(3)}:end=${p.b.toFixed(3)},setpts=(PTS-STARTPTS)${p.speed > 1.001 ? `/${p.speed.toFixed(4)}` : ''}`;
  if (p.pad > 0.01) f += `,tpad=stop_mode=clone:stop_duration=${p.pad.toFixed(3)}`;
  graph.push(`${f},fps=30,settb=AVTB[v${i}]`);
});
const takeLen = [];
takes.forEach((tk, j) => {
  const ids = pieces.map((p, i) => (p.take === tk ? i : -1)).filter((i) => i >= 0);
  graph.push(`${ids.map((i) => `[v${i}]`).join('')}concat=n=${ids.length}:v=1:a=0,settb=AVTB,fps=30[t${j}]`);
  takeLen.push(ids.reduce((n, i) => n + (pieces[i].b - pieces[i].a) / pieces[i].speed + pieces[i].pad, 0));
});
let last = 't0';
let offset = 0;
for (let j = 1; j < takes.length; j++) {
  offset += takeLen[j - 1] - XF;
  graph.push(`[${last}][t${j}]xfade=transition=fade:duration=${XF}:offset=${offset.toFixed(3)}[x${j}]`);
  last = `x${j}`;
}
graph.push(`[${last}]fade=t=in:st=0:d=0.6:color=${CREAM},fade=t=out:st=${(total - 0.9).toFixed(3)}:d=0.9:color=${CREAM},trim=end=${total.toFixed(3)},format=yuv420p[v]`);
graph.push(`[1:a]adelay=${Math.round(LEAD * 1000)}:all=1,apad,atrim=0:${total.toFixed(3)},afade=t=out:st=${(total - 0.8).toFixed(3)}:d=0.8[a]`);
mkdirSync(OUT, { recursive: true });
const out = join(OUT, `${film.id}.mp4`);
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', join(WORK, 'raw', `${film.id}.mp4`), '-i', audio, '-filter_complex', graph.join(';'), '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-maxrate', '2500k', '-bufsize', '5000k', '-g', '60', '-r', '30', '-c:a', 'aac', '-b:a', '128k', '-ac', '1', '-ar', '44100', '-movflags', '+faststart', out]);
execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', '4.8', '-i', out, '-frames:v', '1', '-vf', 'scale=1280:-2', '-q:v', '3', join(OUT, 'poster.jpg')]);

// ---------- 3. subtitles and chapters ----------
const sentences = (text) => text.match(/[^.!?]+[.!?]+["”’]?\s*|[^.!?]+$/g).map((s) => s.trim()).filter(Boolean);
const nl = [];
const en = [];
scenes.forEach((s, k) => {
  const shown = sentences(s.text);
  const said = sentences(s.say);
  if (shown.length !== said.length) throw new Error(`scene ${s.n}: text and say have a different number of sentences`);
  let at = 0;
  const times = said.map((x) => {
    const i = s.say.indexOf(x, at);
    at = i + x.length;
    return [speech[k].at(i) + LEAD, speech[k].to(i + x.length - 1) + LEAD];
  });
  shown.forEach((line, i) => nl.push(...split(line, times[i])));
  const english = sentences(s.en);
  // English: the same moments, sentence by sentence when the counts match, otherwise spread over the scene's words.
  if (english.length === shown.length) english.forEach((line, i) => en.push(...split(line, times[i])));
  else {
    const [a, b] = [times[0][0], times.at(-1)[1]];
    const len = english.reduce((n, x) => n + x.length, 0);
    let t = a;
    for (const line of english) {
      const d = ((b - a) * line.length) / len;
      en.push(...split(line, [t, t + d]));
      t += d;
    }
  }
});
/** A long sentence becomes two cues, split at a comma or colon near the middle. */
function split(line, [a, b]) {
  if (line.length <= 90) return [{ start: a, end: b, text: line }];
  const mid = line.length / 2;
  const cands = [...line.matchAll(/[,:;] /g)].map((m) => m.index + 1);
  const cut = cands.length ? cands.reduce((p, c) => (Math.abs(c - mid) < Math.abs(p - mid) ? c : p)) : line.lastIndexOf(' ', mid);
  const one = line.slice(0, cut).trim();
  const two = line.slice(cut).trim();
  const m = a + ((b - a) * one.length) / (one.length + two.length);
  return [{ start: a, end: m, text: one }, { start: m, end: b, text: two }];
}
const stamp = (t) => {
  const ms = Math.max(0, Math.round(t * 1000));
  return `${String(Math.floor(ms / 3600000)).padStart(2, '0')}:${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
};
const wrap = (text) => {
  if (text.length <= 44) return text;
  const mid = text.length / 2;
  let best = -1;
  for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return best < 0 ? text : `${text.slice(0, best)}\n${text.slice(best + 1)}`;
};
for (const [lang, cues] of [['nl', nl], ['en', en]]) {
  cues.forEach((c, i) => {
    const next = cues[i + 1]?.start ?? total;
    c.end = Math.min(next - 0.04, Math.max(c.end + 0.5, c.start + 1.2));
  });
  writeFileSync(join(OUT, `${film.id}.${lang}.vtt`), ['WEBVTT', '', ...cues.flatMap((c) => [`${stamp(c.start)} --> ${stamp(c.end)}`, wrap(c.text), ''])].join('\n'));
}
const chapters = scenes.map((s, k) => (s.chapter ? { id: s.chapter, start: Number((k === 0 ? 0 : sceneAt[k]).toFixed(2)) } : null)).filter(Boolean);
writeFileSync(join(OUT, 'chapters.json'), JSON.stringify(chapters));

const size = readFileSync(out).length / 1e6;
console.log(`${out}: ${total.toFixed(1)} s, ${size.toFixed(1)} MB, ${takes.length} takes, ${nl.length} Dutch and ${en.length} English subtitles`);
console.log(`chapters: ${chapters.map((c) => `${c.id} ${c.start}s`).join(', ')}`);
if (notes.length) console.log(notes.join('; '));
