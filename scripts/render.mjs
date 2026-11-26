// Render the finished Short: node scripts/render.mjs stories/<name> [out.mp4]
// TOWN_SECONDS=2 renders only the first 2 seconds (a quick test that picture and voice work).
import path from 'node:path';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {chromiumOptions, getBundle, loadStory, timeoutInMilliseconds} from './lib.mjs';

const dir = process.argv[2];
const story = loadStory(dir);
const out = process.argv[3] || path.join(dir, `${path.basename(dir)}.mp4`);
const serveUrl = await getBundle(story);
const inputProps = {story};
const composition = await selectComposition({serveUrl, id: 'Town', inputProps, chromiumOptions, timeoutInMilliseconds});
const secs = Number(process.env.TOWN_SECONDS || 0);
const frameRange = secs > 0 ? [0, Math.min(composition.durationInFrames, Math.round(secs * composition.fps)) - 1] : null;
let last = -1;
const t0 = Date.now();
await renderMedia({composition, serveUrl, inputProps, codec: 'h264', crf: 18, outputLocation: out, frameRange, concurrency: Number(process.env.TOWN_CONCURRENCY || 3), logLevel: 'error', chromiumOptions, timeoutInMilliseconds,
  onProgress: ({progress}) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; console.log(`${p * 10}%`); } }});
console.log(`${out}  ${((frameRange ? frameRange[1] + 1 : composition.durationInFrames) / composition.fps).toFixed(1)} s of video${story.voice ? ', with the voice' : ', SILENT (no voice yet)'}, rendered in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
