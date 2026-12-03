// A free stand-in for the voice, to check the film's timing before paying for the real one: the Mac's Dutch voice
// Claire reads every scene, and each character gets a time spread evenly over its scene.
//   node test-voice.mjs <dir>      writes <dir>/blanche-uitleg.nl.mp3 + .align.json; then: node assemble.mjs --audio <dir>
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { film } from './film.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('usage: node test-voice.mjs <dir>');
mkdirSync(dir, { recursive: true });
const JOIN = '\n\n';
const PAUSE = 0.45;
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const merged = { characters: [], character_start_times_seconds: [], character_end_times_seconds: [] };
const list = [];
const silence = join(dir, 'pause.wav');
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', String(PAUSE), silence]);
let t = 0;
const says = film.scenes.map((s) => s.say ?? s.text);
says.forEach((say, i) => {
  const aiff = join(dir, `s${i + 1}.aiff`);
  const wav = join(dir, `s${i + 1}.wav`);
  execFileSync('say', ['-v', 'Claire', '-r', '185', '-o', aiff, say]);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', aiff, '-ar', '44100', '-ac', '1', wav]);
  const d = dur(wav);
  if (i > 0) for (const ch of JOIN) { merged.characters.push(ch); merged.character_start_times_seconds.push(t - PAUSE); merged.character_end_times_seconds.push(t); }
  [...say].forEach((ch, k) => {
    merged.characters.push(ch);
    merged.character_start_times_seconds.push(t + (d * k) / say.length);
    merged.character_end_times_seconds.push(t + (d * (k + 1)) / say.length);
  });
  list.push(`file '${wav}'`);
  t += d;
  if (i < says.length - 1) { list.push(`file '${silence}'`); t += PAUSE; }
});
writeFileSync(join(dir, 'list.txt'), list.join('\n'));
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-c:a', 'libmp3lame', '-b:a', '128k', join(dir, `${film.id}.nl.mp3`)]);
writeFileSync(join(dir, `${film.id}.nl.align.json`), JSON.stringify({ voice: 'say Claire', text: says.join(JOIN), alignment: merged }));
console.log(`${dir}: ${t.toFixed(1)} s of test voice`);
