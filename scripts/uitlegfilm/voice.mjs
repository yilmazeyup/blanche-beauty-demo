// The Dutch voice of the explainer film, from ElevenLabs. COSTS CREDITS: run with --yes only after the owner said yes
// to the cost. Without --yes it only counts the characters and the expected credits.
//
//   node voice.mjs          count, nothing is sent
//   node voice.mjs --yes    voice the film (writes audio/blanche-uitleg.nl.mp3 + .align.json)
//
// The text is read in three parts, one per part of the film (website, app, panel), each with the text around it as
// context so the voice keeps one tone; the parts are joined with a short pause. /with-timestamps gives every
// character its time, so assemble.mjs fits each scene and each subtitle to the voice exactly.
// Voice: Ruth, Warm and Dynamic Narrator (Netherlands Dutch, from the ElevenLabs library), the voice of Huidly's help
// films, model eleven_v4. The key is read from ~/.elevenlabs_key and never printed. Node 22 or later.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { film } from './film.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const AUDIO = join(HERE, 'audio');
const VOICE = 'YUdpWWny7k5yb4QCeweX';
const MODEL = 'eleven_v4';
const JOIN = '\n\n';
const PAUSE = 0.7; // seconds of quiet between the parts

const scenes = film.scenes.map((s, i) => ({ n: i + 1, say: s.say ?? s.text, chapter: s.chapter }));
// Parts: a new one starts where the app and where the panel begin.
const breaks = new Set(scenes.filter((s) => s.chapter === 'app' || s.chapter === 'studio').map((s) => s.n));
const parts = [];
for (const s of scenes) {
  if (!parts.length || breaks.has(s.n)) parts.push([]);
  parts.at(-1).push(s);
}
const texts = parts.map((p) => p.map((s) => s.say).join(JOIN));
const chars = texts.reduce((n, t) => n + t.length, 0);
console.log(`${scenes.length} scenes in ${parts.length} parts: ${texts.map((t) => t.length).join(' + ')} = ${chars} characters`);
console.log(`expected cost: about ${Math.round(chars * 0.21)}–${Math.round(chars * 0.33)} credits (0.21–0.33 a character on this account)`);
const out = join(AUDIO, `${film.id}.nl.mp3`);
if (!process.argv.includes('--yes')) {
  console.log('\nNothing was sent. Add --yes to voice the film (this spends ElevenLabs credits).');
  process.exit(0);
}
if (existsSync(out) && !process.argv.includes('--force')) {
  console.log(`${out} exists already; --force voices it again (and spends the credits again).`);
  process.exit(1);
}

const key = readFileSync(join(homedir(), '.elevenlabs_key'), 'utf8').trim();
async function speak(text, extra) {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_128`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ text, model_id: MODEL, language_code: 'nl', ...extra }),
    });
    if (res.ok) return res.json();
    const body = (await res.text()).slice(0, 300);
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      console.log(`  ElevenLabs ${res.status}, again in ${attempt * 5} s`);
      await new Promise((r) => setTimeout(r, attempt * 5000));
      continue;
    }
    throw new Error(`ElevenLabs ${res.status}: ${body}`);
  }
}
const duration = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString());

mkdirSync(AUDIO, { recursive: true });
const tmp = join(AUDIO, 'parts');
mkdirSync(tmp, { recursive: true });
const silence = join(tmp, 'pause.mp3');
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', String(PAUSE), '-c:a', 'libmp3lame', '-b:a', '128k', silence]);
// One alignment for the whole text (the parts joined by JOIN), in the film's time: the joins span the pauses.
const merged = { characters: [], character_start_times_seconds: [], character_end_times_seconds: [] };
const list = [];
let t = 0;
for (const [i, text] of texts.entries()) {
  console.log(`voicing part ${i + 1} (${text.length} characters) ...`);
  const r = await speak(text, { previous_text: texts[i - 1]?.slice(-600), next_text: texts[i + 1]?.slice(0, 600) });
  const file = join(tmp, `part-${i + 1}.mp3`);
  writeFileSync(file, Buffer.from(r.audio_base64, 'base64'));
  const d = duration(file);
  if (i > 0) {
    for (const ch of JOIN) {
      merged.characters.push(ch);
      merged.character_start_times_seconds.push(t - PAUSE);
      merged.character_end_times_seconds.push(t);
    }
  }
  const al = r.alignment;
  al.characters.forEach((ch, k) => {
    merged.characters.push(ch);
    merged.character_start_times_seconds.push(t + al.character_start_times_seconds[k]);
    merged.character_end_times_seconds.push(t + al.character_end_times_seconds[k]);
  });
  list.push(`file '${file}'`);
  t += d;
  if (i < texts.length - 1) {
    list.push(`file '${silence}'`);
    t += PAUSE;
  }
  console.log(`  ${d.toFixed(1)} s`);
}
writeFileSync(join(tmp, 'list.txt'), list.join('\n'));
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', join(tmp, 'list.txt'), '-c:a', 'libmp3lame', '-b:a', '128k', out]);
writeFileSync(join(AUDIO, `${film.id}.nl.align.json`), JSON.stringify({ voice: VOICE, model: MODEL, text: texts.join(JOIN), alignment: merged }, null, 1));
rmSync(tmp, { recursive: true, force: true });
console.log(`\n${out} (${duration(out).toFixed(1)} s). Next: node assemble.mjs`);
