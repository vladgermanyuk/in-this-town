// Checks a story file before rendering and says what to fix, in plain words.
//   node scripts/check.mjs stories/<name>
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const story = JSON.parse(fs.readFileSync(path.join(dir, 'story.json'), 'utf8'));
const SPOTS = JSON.parse(fs.readFileSync(path.join(root, 'src', 'spots.json'), 'utf8'));
const ACTS = ['walk', 'wave', 'armsUp', 'cheer', 'dance', 'point', 'handMouth', 'nod', 'shake', 'lookDown', 'lookUp', 'look', 'lean', 'bow', 'sit', 'jump', 'hop', 'fall', 'mood', 'pop', 'face'];
const MOODS = ['happy', 'shock', 'flat', 'sad', 'love', 'angry', 'sleep'];
const HATS = ['none', 'cap', 'tophat', 'hood', 'veil', 'beanie', 'crown'];
const err = [], warn = [];
const E = (i, m) => err.push(`shot ${i + 1}: ${m}`), W = (i, m) => warn.push(`shot ${i + 1}: ${m}`);

if (!story.cast || !Object.keys(story.cast).length) err.push('cast is empty');
for (const [id, c] of Object.entries(story.cast || {})) {
  for (const k of ['skin', 'shirt', 'pants', 'hair']) if (!/^#[0-9a-f]{6}$/i.test(c[k] || '')) err.push(`cast.${id}.${k} must be a colour like #FFD23F`);
  if (c.hat && !HATS.includes(c.hat)) err.push(`cast.${id}.hat "${c.hat}" is unknown. Use: ${HATS.join(', ')}`);
  if (SPOTS[id]) err.push(`cast id "${id}" is also a place name, rename it`);
}
if (!Array.isArray(story.shots) || !story.shots.length) err.push('no shots');
if (!Array.isArray(story.words) || !story.words.length) err.push('no word timings yet: run node scripts/words.mjs first');
const words = story.words || [];
const total = story.shots.reduce((n, s) => n + String(s.say || '').trim().split(/\s+/).filter(Boolean).length, 0);
if (words.length && total !== words.length) err.push(`shots have ${total} words but timings have ${words.length}: run node scripts/words.mjs again`);
if (total < 80 || total > 150) warn.push(`story is ${total} words. 95 to 130 works best (35 to 50 seconds).`);
if (!/^in this (town|world|village|city|kingdom)/i.test(story.shots[0]?.say || '')) warn.push('the first line should start with "In this town, ..."');

const end = words.length ? words[words.length - 1].e + (story.tail ?? 1.5) : 0;
story.shots.forEach((sh, i) => {
  const n = String(sh.say || '').trim().split(/\s+/).filter(Boolean).length;
  if (!n) E(i, 'empty "say". Every shot needs its piece of the narration.');
  const ids = (sh.actors || []).map((a) => a.id);
  const start = words[sh.word]?.s ?? 0, next = story.shots[i + 1];
  const dur = (next ? words[next.word]?.s ?? end : end) - start;
  if (dur > 8) W(i, `lasts ${dur.toFixed(1)} s. Split it: a new picture every 2 to 4 seconds keeps people watching.`);
  if (words.length && dur < 0.5) W(i, `lasts ${dur.toFixed(2)} s, too fast to read. Merge it with the shot next to it (join the "say" lines, keep both actions).`);
  const isPlace = (p) => (typeof p === 'string' ? p in SPOTS || ids.includes(p) : Array.isArray(p) && (p.length === 2 || p.length === 3) && p.every((v) => typeof v === 'number'));
  const tOk = (t) => typeof t === 'number' || (typeof t === 'string' && /^(w\d+|end)\s*([+-]\s*[\d.]+)?$/.test(t.trim()));
  const tCheck = (t, what) => {
    for (const v of Array.isArray(t) ? t : [t]) {
      if (v === undefined) continue;
      if (!tOk(v)) E(i, `${what}: time "${v}" is not valid. Use seconds (1.2), a word of this shot ("w3", "w3+0.2") or "end".`);
      const m = typeof v === 'string' && /^w(\d+)/.exec(v);
      if (m && +m[1] >= n) E(i, `${what}: "${v}" but this shot has only ${n} words (w0 to w${n - 1}).`);
      if (typeof v === 'number' && v > dur + 0.3) W(i, `${what}: time ${v} s is after the shot ends (${dur.toFixed(1)} s).`);
    }
  };
  // walking speed, from the real word timings: distance / time for every walk
  const sec = (v) => {
    if (typeof v === 'number') return v;
    const m = /^(w(\d+)|end)\s*(?:([+-])\s*([\d.]+))?$/.exec(String(v).trim());
    if (!m) return null;
    const base = m[1] === 'end' ? dur : (words[sh.word + Number(m[2])] ? words[sh.word + Number(m[2])].s - start : null);
    return base === null ? null : base + (m[3] ? (m[3] === '-' ? -1 : 1) * Number(m[4]) : 0);
  };
  const xz = (p) => (typeof p === 'string' ? (SPOTS[p] ? [SPOTS[p][0], SPOTS[p][2]] : null) : Array.isArray(p) ? (p.length === 2 ? p : [p[0], p[2]]) : null);
  if (words.length) (sh.actors || []).forEach((a) => {
    let cur = xz(a.at);
    (a.acts || []).filter((x) => x.a === 'walk' && Array.isArray(x.t)).forEach((x) => {
      const to = xz(x.to), t0 = sec(x.t[0]), t1 = sec(x.t[1]);
      if (cur && to && t0 !== null && t1 !== null && t1 > t0) {
        const d = Math.hypot(to[0] - cur[0], to[1] - cur[1]), v = d / (t1 - t0);
        if (v > 2.6) W(i, `actor "${a.id}" walks ${d.toFixed(1)} m in ${(t1 - t0).toFixed(1)} s (${v.toFixed(1)} m/s): that looks like running. Shorten the walk to about ${(1.4 * (t1 - t0)).toFixed(1)} m.`);
        else if (d > 0.5 && v < 0.5) W(i, `actor "${a.id}" walks ${d.toFixed(1)} m in ${(t1 - t0).toFixed(1)} s (${v.toFixed(1)} m/s): that looks like sliding. Lengthen the walk to about ${(1.2 * (t1 - t0)).toFixed(1)} m.`);
      }
      if (to) cur = to;
    });
  });
  if (new Set(ids).size !== ids.length) E(i, 'the same actor is listed twice');
  (sh.actors || []).forEach((a) => {
    if (!story.cast[a.id]) E(i, `actor "${a.id}" is not in cast`);
    if (!isPlace(a.at) || ids.includes(a.at)) E(i, `actor "${a.id}": "at" must be a place name (${Object.keys(SPOTS).join(', ')}) or [x, z] / [x, y, z]`);
    if (a.mood && !MOODS.includes(a.mood)) E(i, `actor "${a.id}": mood "${a.mood}" is unknown. Use: ${MOODS.join(', ')}`);
    if (a.face !== undefined && typeof a.face !== 'number' && a.face !== 'cam' && !isPlace(a.face)) E(i, `actor "${a.id}": "face" must be degrees, "cam", a place or another actor in this shot`);
    (a.acts || []).forEach((x) => {
      if (!ACTS.includes(x.a)) E(i, `actor "${a.id}": action "${x.a}" is unknown. Use: ${ACTS.join(', ')}`);
      tCheck(x.t, `actor "${a.id}" ${x.a}`);
      if (x.a === 'walk' && (!isPlace(x.to) || !Array.isArray(x.t))) E(i, `actor "${a.id}": walk needs "to" (a place) and "t": [start, end]`);
      if (x.a === 'mood' && !MOODS.includes(x.to)) E(i, `actor "${a.id}": mood change to "${x.to}" is unknown`);
    });
  });
  if (!Array.isArray(sh.cam) || !sh.cam.length) E(i, 'no camera. Add "cam": [{"on": ..., "dist": ...}]');
  (sh.cam || []).forEach((k, j) => {
    const on = Array.isArray(k.on) && typeof k.on[0] === 'string' ? k.on : [k.on];
    on.forEach((o) => { if (!isPlace(o)) E(i, `camera key ${j + 1}: "on" target "${JSON.stringify(o)}" is not a place or an actor of this shot`); });
    if (!(k.dist > 0)) E(i, `camera key ${j + 1}: "dist" must be a number above 0`);
    if (k.dist < 1.4) W(i, `camera key ${j + 1}: dist ${k.dist} is very close, the face will be cut.`);
    tCheck(k.t, `camera key ${j + 1}`);
    const lone = on.length === 1 && typeof on[0] === 'string' && ids.includes(on[0]);
    const badge = story.badge && lone;
    if (badge && k.dist < 3.2 && (k.lookY ?? 1.15) > 0.8 && (k.lookY ?? 1.15) < 1.45) W(i, `camera key ${j + 1}: the sign over the head will be cut off. For a close-up use dist 3.3 or more and lookY 1.5.`);
  });
  (sh.props || []).forEach((p) => {
    if (!['sign', 'box', 'burst', 'stream'].includes(p.type)) E(i, `prop type "${p.type}" is unknown. Use: sign, box, burst, stream`);
    for (const k of ['at', 'from', 'to']) if (p[k] !== undefined && !isPlace(p[k])) E(i, `prop ${p.type}: "${k}" is not a place`);
    if (p.t !== undefined) tCheck(p.t, `prop ${p.type}`);
  });
  if (sh.time && !['morning', 'day', 'sunset', 'night'].includes(sh.time)) E(i, `time "${sh.time}" is unknown`);
  if (sh.season && !['summer', 'autumn', 'winter', 'spring'].includes(sh.season)) E(i, `season "${sh.season}" is unknown`);
  if (sh.weather && !['none', 'snow', 'leaves', 'petals', 'rain'].includes(sh.weather)) E(i, `weather "${sh.weather}" is unknown`);
});
if (story.shots.length < 8) warn.push(`only ${story.shots.length} shots. Aim for 12 to 20.`);
for (const w of warn) console.log('WARN  ' + w);
for (const e of err) console.log('ERROR ' + e);
console.log(err.length ? `\n${err.length} error(s). Fix them, then run this again.` : `\nOK: ${story.shots.length} shots, ${total} words${warn.length ? `, ${warn.length} warning(s)` : ''}.`);
process.exit(err.length ? 1 : 0);
