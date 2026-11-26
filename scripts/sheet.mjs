// Check frames: three stills per shot (15%, 55% and 90% through), tiled into contact sheets you can look at.
//   node scripts/sheet.mjs stories/<name>            all shots
//   node scripts/sheet.mjs stories/<name> 3,7,12     only these shots (the other frames stay as they were)
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {renderStill, selectComposition} from '@remotion/renderer';
import {chromiumOptions, getBundle, loadStory, timeoutInMilliseconds} from './lib.mjs';

const dir = process.argv[2];
const only = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
const story = loadStory(dir);
const fps = 60, lead = 0.06;
const end = story.words[story.words.length - 1].e + (story.tail ?? 1.5);
const starts = story.shots.map((s, i) => (i === 0 ? 0 : story.words[s.word].s - lead));
const out = path.join(dir, 'check');
if (!only) fs.rmSync(out, {recursive: true, force: true});
fs.mkdirSync(out, {recursive: true});
const serveUrl = await getBundle(story);
const inputProps = {story};
const composition = await selectComposition({serveUrl, id: 'Town', inputProps, chromiumOptions, timeoutInMilliseconds});
const made = [];
for (let i = 0; i < story.shots.length; i++) {
  if (only && !only.includes(i + 1)) continue;
  const a = starts[i], b = i + 1 < starts.length ? starts[i + 1] : end;
  const parts = [];
  for (const [tag, k] of [['a', 0.15], ['b', 0.55], ['c', 0.9]]) {
    const frame = Math.min(composition.durationInFrames - 1, Math.round((a + (b - a) * k) * fps));
    const f = path.join(out, `shot${String(i + 1).padStart(2, '0')}${tag}.jpg`);
    await renderStill({composition, serveUrl, inputProps, frame, output: f, imageFormat: 'jpeg', jpegQuality: 82, scale: 0.36, logLevel: 'error', chromiumOptions, timeoutInMilliseconds});
    parts.push(f);
  }
  made.push({n: i + 1, parts});
  process.stdout.write(`shot ${i + 1} ok\n`);
}
// one sheet per 3 shots: each shot is three frames side by side, labelled by file name
for (let i = 0; i < made.length; i += 3) {
  const group = made.slice(i, i + 3);
  const files = group.flatMap((g) => g.parts);
  const name = `sheet-shots-${group.map((g) => String(g.n).padStart(2, '0')).join('-')}.jpg`;
  const sheet = path.join(out, name);
  const args = ['-y', '-loglevel', 'error'];
  files.forEach((f) => args.push('-i', f));
  args.push('-filter_complex', `${files.map((_, j) => `[${j}]`).join('')}hstack=${files.length}`, '-update', '1', sheet);
  execFileSync('ffmpeg', args);
  console.log(`${sheet}   (left to right: ${group.map((g) => `shot ${g.n} x3`).join(', ')})`);
}
