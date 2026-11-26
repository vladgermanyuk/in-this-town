// Fills story.json with word timings.
//   node scripts/words.mjs stories/<name>            -> estimated timing (no voice yet)
//   node scripts/words.mjs stories/<name> voice.wav  -> real timing from the recording (whisper.cpp)
// The narration is the shots' "say" lines joined in order. Each shot gets "word" = index of its first word.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';

const dir = process.argv[2];
const voice = process.argv[3];
if (!dir) { console.error('usage: node scripts/words.mjs stories/<name> [voice.wav]'); process.exit(1); }
const file = path.join(dir, 'story.json');
const story = JSON.parse(fs.readFileSync(file, 'utf8'));
const tokens = [];
story.shots.forEach((sh) => {
  sh.word = tokens.length;
  for (const w of String(sh.say || '').trim().split(/\s+/).filter(Boolean)) tokens.push(w);
});
story.narration = story.shots.map((s) => s.say.trim()).join(' ');
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');

const estimate = () => {
  let t = 0.25;
  return tokens.map((w) => {
    const d = 0.17 + 0.038 * Math.min(norm(w).length, 10);
    const s = t; t += d;
    const e = t;
    if (/[.!?]["”]?$/.test(w)) t += 0.34; else if (/[,;:]["”]?$/.test(w)) t += 0.14; else t += 0.02;
    return {w, s: +s.toFixed(3), e: +e.toFixed(3)};
  });
};

// The speech model: WHISPER_MODEL, then models/ in this folder, then the usual cache. If it is nowhere,
// download it once (148 MB), so a missed setup step does not stop the run.
const MODEL_URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin';
const findModel = () => {
  const here = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
  const own = path.join(here, 'models', 'ggml-base.en.bin');
  for (const c of [process.env.WHISPER_MODEL, own, path.join(os.homedir(), '.cache', 'whisper-cpp', 'ggml-base.en.bin')]) if (c && fs.existsSync(c)) return c;
  console.error('speech model not found, downloading it once (148 MB) ...');
  fs.mkdirSync(path.dirname(own), {recursive: true});
  try {
    execFileSync('curl', ['-L', '--fail', '-o', own + '.part', MODEL_URL], {stdio: 'inherit'});
    fs.renameSync(own + '.part', own);
    return own;
  } catch {
    console.error(`could not download the speech model.\nrun ./setup.sh, or put ggml-base.en.bin into ${path.dirname(own)}, or set WHISPER_MODEL to its path`);
    process.exit(1);
  }
};
const need = (cmd) => { try { execFileSync('which', [cmd], {stdio: 'ignore'}); } catch { console.error(`"${cmd}" is not installed. Run ./setup.sh first.`); process.exit(1); } };

let unheard = 0;
const fromVoice = () => {
  if (!fs.existsSync(voice)) { console.error(`voice file not found: ${voice}`); process.exit(1); }
  need('ffmpeg'); need('whisper-cli');
  const wav = path.join(dir, 'voice_16k.wav');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', voice, '-ar', '16000', '-ac', '1', wav]);
  const model = findModel();
  const out = path.join(dir, 'voice_words');
  execFileSync('whisper-cli', ['-m', model, '-f', wav, '-ml', '1', '-sow', '-oj', '-of', out, '--prompt', story.narration.slice(0, 800)], {stdio: 'ignore'});
  const heard = JSON.parse(fs.readFileSync(out + '.json', 'utf8')).transcription
    .map((x) => ({w: norm(x.text), s: x.offsets.from / 1000, e: x.offsets.to / 1000})).filter((x) => x.w);
  // line the written words up with the heard words, in order; fill gaps evenly
  const res = tokens.map((w) => ({w, s: null, e: null}));
  let j = 0;
  tokens.forEach((w, i) => {
    const n = norm(w);
    for (let k = j; k < Math.min(j + 6, heard.length); k++) {
      if (heard[k].w === n || (n.length > 3 && (heard[k].w.startsWith(n.slice(0, 4)) || n.startsWith(heard[k].w.slice(0, 4))))) { res[i].s = heard[k].s; res[i].e = heard[k].e; j = k + 1; break; }
    }
  });
  const total = heard.length ? heard[heard.length - 1].e : tokens.length / 2.6;
  unheard = res.filter((x) => x.s === null).length;
  for (let i = 0; i < res.length; i++) {
    if (res[i].s !== null) continue;
    let a = i - 1, b = i;
    while (b < res.length && res[b].s === null) b++;
    const t0 = a >= 0 ? res[a].e : 0, t1 = b < res.length ? res[b].s : total;
    const n = b - i, step = (t1 - t0) / n;
    for (let k = 0; k < n; k++) { res[i + k].s = t0 + step * k; res[i + k].e = t0 + step * (k + 1); }
    i = b - 1;
  }
  fs.copyFileSync(voice, path.join(dir, 'voice' + path.extname(voice)));
  story.voice = `${path.basename(dir)}/voice${path.extname(voice)}`;
  return res.map((x) => ({w: x.w, s: +x.s.toFixed(3), e: +x.e.toFixed(3)}));
};

story.words = voice ? fromVoice() : estimate();
if (!voice) story.voice = null;
fs.writeFileSync(file, JSON.stringify(story, null, 1));
const end = story.words[story.words.length - 1].e;
console.log(`${tokens.length} words, ${story.shots.length} shots, ${end.toFixed(1)} s of narration, ${(tokens.length / end * 60).toFixed(0)} wpm (${voice ? 'from the recording' : 'estimated'})`);
const short = [];
story.shots.forEach((sh, i) => {
  const next = story.shots[i + 1];
  const s = story.words[sh.word].s, e = next ? story.words[next.word].s : end + (story.tail ?? 1.5);
  if (e - s < 0.5) short.push(i + 1);
  console.log(`  shot ${String(i + 1).padStart(2)}  ${s.toFixed(2).padStart(6)} s  ${(e - s).toFixed(2)} s  ${sh.say.slice(0, 60)}`);
});
if (voice && unheard > tokens.length * 0.15) console.log(`WARN  ${unheard} of ${tokens.length} words were not found in the recording, their timing is a guess. Was the story read word for word?`);
if (short.length) console.log(`WARN  shorter than 0.5 s: shot ${short.join(', ')}. Too fast to read. Merge each with the shot next to it (join the "say" lines, keep both actions), then run this again.`);
if (voice) console.log('Next: node scripts/check.mjs (walks were sized for the estimated timing: fix any speed warning), then the sheets, then render.');
