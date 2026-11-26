// Shared by sheet.mjs and render.mjs: one cached bundle, GPU rendering, generous timeouts.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {bundle} from '@remotion/bundler';

export const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
// 'angle' draws on the graphics card. The default software renderer is 50x slower on the busy shots
// and times out. On a machine with no GPU set TOWN_GL=swangle.
export const chromiumOptions = {gl: process.env.TOWN_GL || 'angle'};
export const timeoutInMilliseconds = 180000;

export const loadStory = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'story.json'), 'utf8'));

// The voice is served from the bundle's own copy of public/. A cached bundle was made before this
// voice existed, so copy the file into public/ AND into the bundle every time.
const putVoice = (story, bundleDir) => {
  if (!story || !story.voice) return;
  const src = path.join(root, 'stories', story.voice);
  if (!fs.existsSync(src)) throw new Error(`voice file is missing: ${src}\nrun: node scripts/words.mjs stories/<name> <voice file>`);
  for (const base of [path.join(root, 'public'), path.join(bundleDir, 'public')]) {
    const dst = path.join(base, story.voice);
    fs.mkdirSync(path.dirname(dst), {recursive: true});
    fs.copyFileSync(src, dst);
  }
};

// Re-bundling takes about 20 s. Reuse the bundle until a file in src/ changes.
export const getBundle = async (story) => {
  const src = path.join(root, 'src');
  const h = crypto.createHash('sha1');
  for (const f of fs.readdirSync(src).sort()) h.update(f + fs.statSync(path.join(src, f)).mtimeMs);
  const key = h.digest('hex').slice(0, 12);
  let dir = path.join(root, 'work', 'bundle-' + key);
  if (!fs.existsSync(path.join(dir, 'index.html'))) {
    fs.mkdirSync(path.join(root, 'work'), {recursive: true});
    fs.mkdirSync(path.join(root, 'public'), {recursive: true});
    for (const d of fs.readdirSync(path.join(root, 'work'))) if (d.startsWith('bundle-')) fs.rmSync(path.join(root, 'work', d), {recursive: true, force: true});
    dir = await bundle({entryPoint: path.join(src, 'index.ts'), publicDir: path.join(root, 'public'), outDir: dir});
  }
  putVoice(story, dir);
  return dir;
};
