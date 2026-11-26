// The engine: reads a story file (words with times, cast, shots) and draws the Short.
// Shots cut on words. Camera moves are eased and never frozen. Captions come from the words.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {AbsoluteFill, Audio, Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Inter';
import {Badge, Look, Mood, Person, Pose} from './person';
import {FONT, Mat, SEASON, SPOTS, Season, TIME, TimeOfDay, V3, World, canvasTex, plane, rb} from './world';

loadFont('normal', {weights: ['800', '900'], subsets: ['latin']});

/* ---------- story file types ---------- */
export type TimeRef = number | string; // seconds from the shot start, or "w12", "w12+0.3", "end", "end-0.5"
export type Place = string | number[];
export type Act = {a: string; t?: TimeRef | [TimeRef, TimeRef]; to?: Place | number | string; backwards?: boolean};
export type ActorSpec = {id: string; at: Place; face?: number | Place; mood?: Mood; sit?: boolean; badge?: string | false; badgeOff?: boolean; acts?: Act[]};
export type CamKey = {t?: TimeRef; on: Place | string[]; dist: number; height?: number; angle?: number; lookY?: number; fov?: number; ease?: 'soft' | 'linear' | 'whip' | 'out'};
export type Prop =
  | {type: 'sign'; text: string | string[]; at: Place; y?: number; face?: number; w?: number; color?: string; ink?: string; post?: boolean; t?: [TimeRef, TimeRef]}
  | {type: 'box'; at: Place; size: [number, number, number]; color: string; round?: number; glow?: number}
  | {type: 'burst'; at: Place; t: TimeRef; n?: number; colors?: string[]}
  | {type: 'stream'; from: Place; to: Place; t: [TimeRef, TimeRef]; n?: number; text?: string; color?: string};
export type Shot = {say: string; word?: number; note?: string; time?: TimeOfDay; season?: Season; weather?: 'none' | 'snow' | 'leaves' | 'petals' | 'rain'; label?: string; cam: CamKey[]; actors: ActorSpec[]; props?: Prop[]};
export type Word = {w: string; s: number; e: number};
export type Story = {title: string; narration: string; words: Word[]; voice?: string | null; badge?: string | null; cast: Record<string, Look>; shots: Shot[]; tail?: number};

export const FPS = 60;
const LEAD = 0.06;
export const storyDuration = (s: Story) => (s.words.length ? s.words[s.words.length - 1].e : 4) + (s.tail ?? 1.5);
export const shotStarts = (s: Story) => {
  const out: number[] = [];
  s.shots.forEach((sh, i) => {
    const w = s.words[Math.min(Math.max(sh.word ?? 0, 0), s.words.length - 1)];
    const t = i === 0 ? 0 : Math.max((w ? w.s : 0) - LEAD, out[i - 1] + 0.2);
    out.push(t);
  });
  return out;
};

/* ---------- helpers ---------- */
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const SOFT = Easing.bezier(0.42, 0, 0.22, 1);
const EASE: Record<string, (x: number) => number> = {soft: SOFT, linear: (x) => x, whip: Easing.bezier(0.7, 0, 0.12, 1), out: Easing.out(Easing.cubic)};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const c01 = (x: number) => Math.min(1, Math.max(0, x));
const sm = (x: number) => { const k = c01(x); return k * k * (3 - 2 * k); };
const rnd = (i: number, salt = 0) => { const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return v - Math.floor(v); };
const angLerp = (a: number, b: number, k: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

type Ctx = {story: Story; start: number; dur: number; w0: number};
const tref = (r: TimeRef | undefined, c: Ctx, dflt = 0): number => {
  if (r === undefined) return dflt;
  if (typeof r === 'number') return r;
  const m = /^(w(\d+)|end)\s*([+-]\s*[\d.]+)?$/.exec(r.trim());
  if (!m) return dflt;
  const off = m[3] ? parseFloat(m[3].replace(/\s/g, '')) : 0;
  if (m[1] === 'end') return c.dur + off;
  const w = c.story.words[Math.min(c.w0 + parseInt(m[2], 10), c.story.words.length - 1)];
  return (w ? w.s : 0) - c.start + off;
};
const range = (t: Act['t'], c: Ctx): [number, number] => (Array.isArray(t) ? [tref(t[0], c, 0), tref(t[1], c, c.dur)] : [tref(t as TimeRef | undefined, c, 0), c.dur]);
const gate = (tt: number, a: number, b: number, ramp = 0.18) => sm((tt - a) / ramp) * (1 - sm((tt - b) / ramp));

const place = (p: Place | undefined, pos: Record<string, V3>): V3 => {
  if (p === undefined) return [0, 0, 0];
  if (typeof p === 'string') return pos[p] ?? SPOTS[p] ?? [0, 0, 0];
  return p.length >= 3 ? [p[0], p[1], p[2]] : [p[0], 0, p[1]];
};

/* ---------- actors ---------- */
const STRIDE = 4.6;
type Resolved = {spec: ActorSpec; pose: Pose; badgeOn: boolean; popK: number};

const basePositions = (shot: Shot, tt: number, c: Ctx) => {
  const pos: Record<string, V3> = {};
  const walk: Record<string, {phase: number; amp: number; yaw: number | null; yawK: number}> = {};
  for (const a of shot.actors) {
    let p = place(a.at, {});
    let phase = 0, amp = 0, yaw: number | null = null, yawK = 0;
    const walks = (a.acts ?? []).filter((x) => x.a === 'walk').map((x) => ({x, r: range(x.t, c)})).sort((u, v) => u.r[0] - v.r[0]);
    for (const {x, r} of walks) {
      const to = place(x.to as Place, {});
      const k = c01((tt - r[0]) / Math.max(r[1] - r[0], 0.01));
      const e = 0.5 - Math.cos(Math.PI * k) / 2;
      const d = Math.hypot(to[0] - p[0], to[2] - p[2]);
      if (tt >= r[0]) {
        const dir = Math.atan2(to[0] - p[0], to[2] - p[2]) + (x.backwards ? Math.PI : 0);
        phase += d * e * STRIDE;
        const a2 = k > 0 && k < 1 ? c01(Math.sin(Math.PI * k) * 1.6) : 0;
        amp = Math.max(amp, a2);
        const w = sm((tt - r[0]) / 0.25) * (1 - sm((tt - r[1]) / 0.35));
        if (w > yawK) { yawK = w; yaw = dir; }
        p = [lerp(p[0], to[0], e), lerp(p[1], to[1], e), lerp(p[2], to[2], e)];
      }
    }
    pos[a.id] = p;
    walk[a.id] = {phase, amp, yaw, yawK};
  }
  return {pos, walk};
};

const yawTo = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2]);
const faceYaw = (f: ActorSpec['face'], me: V3, pos: Record<string, V3>, cam: V3) => {
  if (f === undefined) return 0;
  if (typeof f === 'number') return (f * Math.PI) / 180;
  if (f === 'cam') return yawTo(me, cam);
  return yawTo(me, place(f, pos));
};

const resolveActors = (shot: Shot, tt: number, c: Ctx, cam: V3): Resolved[] => {
  const {pos, walk} = basePositions(shot, tt, c);
  return shot.actors.map((a) => {
    const me = pos[a.id];
    const acts = a.acts ?? [];
    let y = me[1];
    // facing: base, then timed "face" changes, then walking direction on top
    let yaw = faceYaw(a.face, me, pos, cam);
    for (const x of acts.filter((v) => v.a === 'face').map((v) => ({v, t0: range(v.t, c)[0]})).sort((u, v) => u.t0 - v.t0)) {
      yaw = angLerp(yaw, faceYaw(x.v.to as ActorSpec['face'], me, pos, cam), sm((tt - x.t0) / 0.3));
    }
    const w = walk[a.id];
    if (w.yaw !== null) yaw = angLerp(yaw, w.yaw, w.yawK);
    let mood: Mood = a.mood ?? 'happy';
    let headYaw = 0, headPitch = 0, tilt = 0, sit = a.sit ? 1 : 0;
    let armL: number | null = null, armR: number | null = null, armLz = 0, armRz = 0;
    let badgeOn = !a.badgeOff, popK = 0;
    const setArms = (l: number | null, r: number | null, k: number, lz = 0, rz = 0) => {
      if (k <= 0.001) return;
      if (l !== null) { armL = lerp(armL ?? 0, l, k); armLz = lerp(armLz, lz, k); }
      if (r !== null) { armR = lerp(armR ?? 0, r, k); armRz = lerp(armRz, rz, k); }
    };
    for (const x of acts) {
      const [t0, t1] = range(x.t, c);
      const g = gate(tt, t0, t1);
      const u = tt - t0;
      switch (x.a) {
        case 'mood': if (tt >= t0) mood = x.to as Mood; break;
        case 'pop': if (tt >= t0) { badgeOn = false; popK = c01(1 - u / 0.35); } break;
        case 'wave': setArms(null, -2.75, g, 0, 0.25 + Math.sin(u * 11) * 0.24); break;
        case 'armsUp': setArms(-2.85, -2.85, g, 0.2, 0.2); break;
        case 'cheer': setArms(-2.85, -2.85, g, 0.22, 0.22); y += Math.abs(Math.sin(u * 8.5)) * 0.14 * g; break;
        case 'dance': setArms(-1.8 + Math.sin(u * 9) * 0.9, -1.8 - Math.sin(u * 9) * 0.9, g, 0.2, 0.2); y += Math.abs(Math.sin(u * 9)) * 0.08 * g; headYaw += Math.sin(u * 4.5) * 0.25 * g; break;
        case 'point': setArms(null, -1.5, g); break;
        case 'handMouth': setArms(null, -2.3, g, 0, -0.62); break;
        case 'nod': headPitch += Math.sin(u * 12) * 0.26 * g; break;
        case 'shake': headYaw += Math.sin(u * 13) * 0.42 * g; break;
        case 'lookDown': headPitch += 0.58 * g; break;
        case 'lookUp': headPitch -= 0.5 * g; break;
        case 'look': { const d = angLerp(0, faceYaw(x.to as ActorSpec['face'], me, pos, cam) - yaw, 1); headYaw += Math.max(-1.25, Math.min(1.25, d)) * g; break; }
        case 'lean': tilt += 0.2 * g; break;
        case 'bow': tilt += 0.55 * g; break;
        case 'sit': sit = Math.max(sit, g); break;
        case 'jump': { const k = c01(u / 0.55); if (u >= 0 && k < 1) { y += 0.55 * 4 * k * (1 - k); setArms(-2.8, -2.8, Math.sin(Math.PI * k), 0.2, 0.2); } break; }
        case 'hop': { const k = c01(u / 0.3); if (u >= 0 && k < 1) y += 0.2 * 4 * k * (1 - k); break; }
        case 'fall': { if (u >= 0) { const k = Easing.bounce(c01(u / 0.55)); tilt -= 1.52 * k; setArms(-1.2, -1.2, k, 0.9, 0.9); } break; }
        default: break;
      }
    }
    const pose: Pose = {x: me[0], y, z: me[2], yaw, tilt, walk: w.phase, amp: w.amp * (1 - sit), headYaw, headPitch, armL, armR, armLz, armRz, sit, mood};
    return {spec: a, pose, badgeOn, popK};
  });
};

/* ---------- camera ---------- */
type CamState = {pos: V3; look: V3; fov: number};
const camKey = (k: CamKey, pos: Record<string, V3>, drift = 1): CamState => {
  let tg: V3;
  if (Array.isArray(k.on) && typeof k.on[0] === 'string') {
    const pts = (k.on as string[]).map((id) => place(id, pos));
    tg = [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length) as V3;
  } else tg = place(k.on as Place, pos);
  const a = ((k.angle ?? 0) * Math.PI) / 180;
  const d = k.dist * drift;
  const lookY = k.lookY ?? (tg[1] > 1 ? 0 : 1.15);
  return {pos: [tg[0] + Math.sin(a) * d, tg[1] + (k.height ?? 1.7), tg[2] + Math.cos(a) * d], look: [tg[0], tg[1] + lookY, tg[2]], fov: k.fov ?? 46};
};
const camAt = (shot: Shot, tt: number, c: Ctx, pos: Record<string, V3>): CamState => {
  const keys = shot.cam.map((k, i) => ({k, t: k.t === undefined ? (i === 0 ? 0 : c.dur) : tref(k.t, c)})).sort((u, v) => u.t - v.t);
  if (keys.length === 1) return camKey(keys[0].k, pos, 1 - 0.05 * SOFT(c01(tt / Math.max(c.dur, 0.1))));
  let i = 0;
  while (i < keys.length - 2 && tt >= keys[i + 1].t) i++;
  const A = camKey(keys[i].k, pos), B = camKey(keys[i + 1].k, pos);
  const k = (EASE[keys[i + 1].k.ease ?? 'soft'] ?? SOFT)(c01((tt - keys[i].t) / Math.max(keys[i + 1].t - keys[i].t, 0.01)));
  const mix = (u: V3, v: V3) => [lerp(u[0], v[0], k), lerp(u[1], v[1], k), lerp(u[2], v[2], k)] as V3;
  return {pos: mix(A.pos, B.pos), look: mix(A.look, B.look), fov: lerp(A.fov, B.fov, k)};
};

const Rig: React.FC<{cam: CamState; time: TimeOfDay}> = ({cam, time}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const sun = useMemo(() => {
    const l = new THREE.DirectionalLight('#ffffff', 1);
    l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03;
    const sc = l.shadow.camera; sc.left = -15; sc.right = 15; sc.top = 15; sc.bottom = -15; sc.near = 0.5; sc.far = 70; sc.updateProjectionMatrix();
    return l;
  }, []);
  const T = TIME[time];
  camera.position.set(...cam.pos);
  camera.fov = cam.fov;
  camera.lookAt(new THREE.Vector3(...cam.look));
  camera.updateProjectionMatrix();
  sun.color.set(T.sun); sun.intensity = T.sunK;
  sun.position.set(cam.look[0] + T.dir[0] * 2, T.dir[1] * 2, cam.look[2] + T.dir[2] * 2);
  sun.target.position.set(cam.look[0], 0, cam.look[2]);
  sun.target.updateMatrixWorld();
  return (
    <>
      <primitive object={sun} />
      <primitive object={sun.target} />
      <hemisphereLight args={[T.hemiSky, '#8FCB7A', T.hemiK]} />
      <fog attach="fog" args={[T.fog, 24, 78]} />
    </>
  );
};

/* ---------- props ---------- */
const signTex = (text: string, bg: string, ink: string) =>
  canvasTex(`sign-${text}-${bg}-${ink}`, 512, 256, (x) => {
    x.fillStyle = bg; x.beginPath(); x.roundRect(6, 6, 500, 244, 26); x.fill();
    x.lineWidth = 12; x.strokeStyle = ink; x.stroke();
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    let size = 150;
    do { x.font = `900 ${size}px ${FONT}`; size -= 6; } while (x.measureText(text).width > 440 && size > 30);
    x.fillText(text, 256, 134);
  });

const PropView: React.FC<{p: Prop; tt: number; c: Ctx; pos: Record<string, V3>}> = ({p, tt, c, pos}) => {
  if (p.type === 'box') {
    const at = place(p.at, pos);
    return <mesh geometry={rb(p.size[0], p.size[1], p.size[2], p.round ?? 0.05)} position={[at[0], at[1] + p.size[1] / 2, at[2]]} castShadow receiveShadow><Mat c={p.color} glow={p.color} glowK={p.glow ?? 0} /></mesh>;
  }
  if (p.type === 'sign') {
    const at = place(p.at, pos);
    const texts = Array.isArray(p.text) ? p.text : [p.text];
    const [t0, t1] = p.t ? [tref(p.t[0], c), tref(p.t[1], c)] : [0, c.dur];
    const f = c01((tt - t0) / Math.max(t1 - t0, 0.01)) * texts.length;
    const i = Math.min(texts.length - 1, Math.floor(f));
    const pop = texts.length > 1 ? 1 + 0.12 * (1 - c01((f - i) * 4)) : 1;
    const w = p.w ?? 1.6, h = w / 2, y = p.y ?? 1.75;
    return (
      <group position={[at[0], at[1], at[2]]} rotation={[0, ((p.face ?? 0) * Math.PI) / 180, 0]}>
        {p.post === false ? null : <mesh geometry={rb(0.1, y, 0.1, 0.03)} position={[0, y / 2, -0.06]} castShadow><Mat c="#6B4A3A" /></mesh>}
        <mesh geometry={rb(w + 0.1, h + 0.1, 0.08, 0.04)} position={[0, y, 0]} scale={pop} castShadow><Mat c={p.color ?? '#FFFFFF'} /></mesh>
        <mesh geometry={plane(w, h)} position={[0, y, 0.046 * pop]} scale={pop}><meshBasicMaterial map={signTex(texts[i], p.color ?? '#FFFFFF', p.ink ?? '#1B1B22')} toneMapped={false} /></mesh>
      </group>
    );
  }
  if (p.type === 'burst') {
    const at = place(p.at, pos);
    const u = tt - tref(p.t, c);
    if (u < 0 || u > 3.2) return null;
    const cols = p.colors ?? ['#FF5D5D', '#FFD84A', '#4AC3FF', '#7DE08A', '#C79BFF', '#FFFFFF'];
    return (
      <>
        {Array.from({length: p.n ?? 70}, (_, i) => {
          const a = rnd(i, 1) * Math.PI * 2, sp = 1.2 + rnd(i, 2) * 2.4, up = 3 + rnd(i, 3) * 3.2;
          const yy = at[1] + 2.4 + up * u - 4.9 * u * u * 0.8;
          if (yy < 0.05) return null;
          return <mesh key={i} geometry={rb(0.1, 0.1, 0.03, 0.01)} position={[at[0] + Math.sin(a) * sp * u, yy, at[2] + Math.cos(a) * sp * u * 0.6]} rotation={[u * 7 + i, u * 5 + i * 2, 0]}><meshBasicMaterial color={cols[i % cols.length]} toneMapped={false} /></mesh>;
        })}
      </>
    );
  }
  if (p.type === 'stream') {
    const A = place(p.from, pos), B = place(p.to, pos);
    const [t0, t1] = [tref(p.t[0], c), tref(p.t[1], c)];
    const n = p.n ?? 36, fly = 0.75;
    return (
      <>
        {Array.from({length: n}, (_, i) => {
          const k = (tt - (t0 + ((t1 - t0 - fly) * i) / Math.max(n - 1, 1))) / fly;
          if (k <= 0 || k >= 1) return null;
          const e = Easing.inOut(Easing.quad)(k);
          const q: V3 = [lerp(A[0], B[0], e) + (rnd(i, 4) - 0.5) * 0.5, lerp(A[1], B[1] + 1.9, e) + Math.sin(Math.PI * k) * (1.2 + rnd(i, 5) * 0.8), lerp(A[2], B[2], e) + (rnd(i, 6) - 0.5) * 0.5];
          return p.text !== undefined
            ? <Badge key={i} p={q} text={p.text} off={false} scale={1.0 + 0.5 * Math.sin(Math.PI * k)} />
            : <mesh key={i} geometry={rb(0.16, 0.16, 0.16, 0.04)} position={q} rotation={[k * 6, k * 4, 0]}><Mat c={p.color ?? '#FFD84A'} /></mesh>;
        })}
      </>
    );
  }
  return null;
};

const Weather: React.FC<{kind: NonNullable<Shot['weather']>; t: number; around: V3}> = ({kind, t, around}) => {
  if (kind === 'none') return null;
  const n = kind === 'rain' ? 200 : 170, H = 11;
  const col = kind === 'snow' ? ['#FFFFFF'] : kind === 'leaves' ? ['#E8873A', '#D9A441', '#C0563F'] : kind === 'petals' ? ['#F7A8C4', '#FFD1E0'] : ['#BFD9F2'];
  const v = kind === 'snow' ? 1.1 : kind === 'rain' ? 13 : 1.5;
  return (
    <>
      {Array.from({length: n}, (_, i) => {
        const x = around[0] + (rnd(i, 7) - 0.5) * 18 + (kind === 'rain' ? 0 : Math.sin(t * (0.7 + rnd(i, 8)) + i) * 0.5);
        const z = around[2] + (rnd(i, 9) - 0.5) * 18;
        const y = H - ((rnd(i, 10) * H + t * v * (0.7 + rnd(i, 11) * 0.6)) % H);
        const g = kind === 'rain' ? rb(0.025, 0.5, 0.025, 0.01) : kind === 'snow' ? rb(0.09, 0.09, 0.09, 0.03) : rb(0.16, 0.02, 0.12, 0.01);
        return <mesh key={i} geometry={g} position={[x, y, z]} rotation={kind === 'snow' || kind === 'rain' ? [0, 0, 0] : [t * 2 + i, t * 1.4 + i, i]}><meshBasicMaterial color={col[i % col.length]} toneMapped={false} /></mesh>;
      })}
    </>
  );
};

/* ---------- captions ---------- */
type Cap = {s: number; e: number; text: string; hot: boolean};
export const buildCaptions = (words: Word[]): Cap[] => {
  const caps: Cap[] = [];
  let cur: Word[] = [], quote = false, curHot = false;
  const flush = () => {
    if (!cur.length) return;
    caps.push({s: cur[0].s, e: cur[cur.length - 1].e, text: cur.map((w) => w.w.replace(/["“”]/g, '')).join(' ').replace(/\.{2,}$/, '…').replace(/[.,]$/g, '').toUpperCase(), hot: curHot});
    cur = []; curHot = false;
  };
  for (const w of words) {
    const opens = /^["“]/.test(w.w), closes = /["”][.,!?]*$/.test(w.w);
    if (opens) { flush(); quote = true; }
    const len = cur.reduce((s, x) => s + x.w.length + 1, 0) + w.w.length;
    if (cur.length >= 3 || len > 15) flush();
    cur.push(w);
    if (quote) curHot = true;
    if (closes) { flush(); quote = false; }
    else if (/[.!?,:;]["”]?$/.test(w.w)) flush();
  }
  flush();
  for (let i = 0; i < caps.length; i++) caps[i].e = i + 1 < caps.length ? Math.min(caps[i + 1].s, caps[i].e + 0.6) : caps[i].e + 0.5;
  return caps;
};

/* ---------- the composition ---------- */
const Scene: React.FC<{story: Story; shot: Shot; tt: number; t: number; c: Ctx}> = ({story, shot, tt, t, c}) => {
  const {pos} = basePositions(shot, tt, c);
  const cam = camAt(shot, tt, c, pos);
  const actors = resolveActors(shot, tt, c, cam.pos);
  const time = shot.time ?? 'day';
  return (
    <>
      <Rig cam={cam} time={time} />
      <World t={t} time={time} season={shot.season ?? 'summer'} />
      {actors.map((a) => {
        const look = story.cast[a.spec.id];
        if (!look) return null;
        const text = a.spec.badge === false ? null : (a.spec.badge ?? story.badge ?? null);
        const sc = look.scale ?? 1;
        const hatUp = look.hat === 'tophat' ? 0.5 : look.hat === 'crown' ? 0.3 : 0.1;
        const up = Math.cos(a.pose.tilt);
        return (
          <React.Fragment key={a.spec.id}>
            <Person pose={a.pose} look={look} />
            {text ? <Badge p={[a.pose.x + Math.sin(a.pose.yaw) * Math.sin(a.pose.tilt) * 1.7 * sc, a.pose.y + (2.25 + hatUp) * sc * Math.max(up, 0.3) - a.pose.sit * 0.3 * sc + Math.sin(t * 2.2 + a.pose.x) * 0.04, a.pose.z + Math.cos(a.pose.yaw) * Math.sin(a.pose.tilt) * 1.7 * sc]} text={text} off={!a.badgeOn} scale={(0.95 + a.popK * 0.7) * (0.85 + 0.15 * sc)} /> : null}
          </React.Fragment>
        );
      })}
      {(shot.props ?? []).map((p, i) => <PropView key={i} p={p} tt={tt} c={c} pos={pos} />)}
      <Weather kind={shot.weather ?? (shot.season === 'winter' ? 'snow' : shot.season === 'autumn' ? 'leaves' : 'none')} t={t} around={cam.look} />
    </>
  );
};

export const Town: React.FC<{story: Story}> = ({story}) => {
  const {fps} = useVideoConfig();
  const t = useCurrentFrame() / fps;
  const starts = useMemo(() => shotStarts(story), [story]);
  const total = storyDuration(story);
  let i = 0;
  while (i < starts.length - 1 && t >= starts[i + 1]) i++;
  const shot = story.shots[i];
  const c: Ctx = {story, start: starts[i], dur: (i + 1 < starts.length ? starts[i + 1] : total) - starts[i], w0: shot.word ?? 0};
  const tt = t - c.start;
  const caps = useMemo(() => buildCaptions(story.words), [story]);
  const cap = caps.find((k) => t >= k.s - 0.03 && t < k.e);
  const pop = cap ? interpolate(t - cap.s, [-0.03, 0.07, 0.17], [0.84, 1.06, 1], {...cl, easing: Easing.out(Easing.cubic)}) : 1;
  const sky = TIME[shot.time ?? 'day'].sky;
  const size = cap ? (cap.text.length > 13 ? 84 : cap.text.length > 9 ? 100 : 116) : 100;
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${sky[0]} 0%, ${sky[1]} 40%, ${sky[2]} 62%)`}}>
      <ThreeCanvas shadows flat width={1080} height={1920} camera={{fov: 46, near: 0.1, far: 220}} gl={{antialias: true}}>
        <Scene story={story} shot={shot} tt={tt} t={t} c={c} />
      </ThreeCanvas>
      {shot.label ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: 210, display: 'flex', justifyContent: 'center'}}>
          <div style={{fontFamily: FONT, fontWeight: 900, fontSize: 64, color: '#14141A', background: '#FFFFFF', border: '8px solid #14141A', borderRadius: 30, padding: '10px 36px', transform: `scale(${interpolate(tt, [0, 0.12, 0.22], [0.8, 1.06, 1], cl)})`}}>{shot.label}</div>
        </div>
      ) : null}
      {cap ? (
        <div style={{position: 'absolute', left: 40, right: 40, top: 1290, textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1, letterSpacing: '-0.02em', color: cap.hot ? '#FFE14A' : '#FFFFFF', WebkitTextStroke: '18px #14141A', paintOrder: 'stroke fill', transform: `scale(${pop})`, textShadow: '0 10px 0 rgba(20,20,26,0.35)'}}>
          {cap.text}
        </div>
      ) : null}
      {story.voice ? <Audio src={staticFile(story.voice)} /> : null}
    </AbsoluteFill>
  );
};
