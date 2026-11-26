// The town: one street with two homes facing each other, and a square with a clock, a podium and an arch.
// Everything is rounded boxes drawn in code. No game assets.
import React from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import SPOTS_JSON from './spots.json';

export type V3 = [number, number, number];
export type TimeOfDay = 'morning' | 'day' | 'sunset' | 'night';
export type Season = 'summer' | 'autumn' | 'winter' | 'spring';

/* ---------- caches ---------- */
const GEO: Record<string, THREE.BufferGeometry> = {};
export const rb = (w: number, h: number, d: number, r = 0.05) => {
  const k = `rb${w}|${h}|${d}|${r}`;
  if (!GEO[k]) GEO[k] = new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2));
  return GEO[k];
};
export const pyramid = (r: number, h: number) => {
  const k = `py${r}|${h}`;
  if (!GEO[k]) { const g = new THREE.ConeGeometry(r, h, 4); g.rotateY(Math.PI / 4); GEO[k] = g; }
  return GEO[k];
};
export const cyl = (r: number, h: number, seg = 14) => {
  const k = `cy${r}|${h}|${seg}`;
  if (!GEO[k]) GEO[k] = new THREE.CylinderGeometry(r, r, h, seg);
  return GEO[k];
};
export const plane = (w: number, h: number) => {
  const k = `pl${w}|${h}`;
  if (!GEO[k]) GEO[k] = new THREE.PlaneGeometry(w, h);
  return GEO[k];
};
const TEX: Record<string, THREE.CanvasTexture> = {};
export const canvasTex = (key: string, w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
  if (TEX[key]) return TEX[key];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  TEX[key] = t;
  return t;
};
export const FONT = '"Inter", "Helvetica Neue", Arial, sans-serif';
export const Mat: React.FC<{c: string; rough?: number; glow?: string; glowK?: number}> = ({c, rough = 0.62, glow, glowK = 0}) => (
  <meshStandardMaterial color={c} roughness={rough} metalness={0} emissive={glow ?? '#000000'} emissiveIntensity={glowK} />
);

/* ---------- looks per time of day and season ---------- */
export const TIME: Record<TimeOfDay, {sky: [string, string, string]; sun: string; sunK: number; hemiSky: string; hemiK: number; fog: string; dir: V3; lamp: number; win: number; cloud: string}> = {
  morning: {sky: ['#7FC6FF', '#BFE4FF', '#FFEBD0'], sun: '#FFE9C4', sunK: 2.1, hemiSky: '#E6F3FF', hemiK: 1.2, fog: '#E6F1FA', dir: [-9, 9, 7], lamp: 0.2, win: 0.2, cloud: '#FFFFFF'},
  day: {sky: ['#5DB9FF', '#A9DBFF', '#CFEBFF'], sun: '#FFF4DC', sunK: 2.3, hemiSky: '#DDF1FF', hemiK: 1.25, fog: '#CFEBFF', dir: [-7, 12, 8], lamp: 0.1, win: 0.25, cloud: '#FFFFFF'},
  sunset: {sky: ['#5B6BC0', '#F59E7A', '#FFD9A0'], sun: '#FFB06A', sunK: 2.1, hemiSky: '#FFD2B0', hemiK: 1.0, fog: '#FFD2A8', dir: [-10, 4.5, 4], lamp: 1.2, win: 1.1, cloud: '#FFD9C2'},
  night: {sky: ['#0C1230', '#1C2658', '#34428A'], sun: '#9DB4FF', sunK: 0.75, hemiSky: '#7F90D8', hemiK: 0.6, fog: '#222E63', dir: [6, 10, 6], lamp: 2.2, win: 1.8, cloud: '#55649E'},
};
export const SEASON: Record<Season, {leaf: [string, string]; grass: string; roofTint: string | null}> = {
  summer: {leaf: ['#4FAE5B', '#62C06A'], grass: '#7CCB6A', roofTint: null},
  autumn: {leaf: ['#E8873A', '#D9A441'], grass: '#A9BD5E', roofTint: null},
  winter: {leaf: ['#EEF6FC', '#DCEAF4'], grass: '#EDF4F8', roofTint: '#F4F9FD'},
  spring: {leaf: ['#F7A8C4', '#8FD48A'], grass: '#86D477', roofTint: null},
};

/* ---------- named places an author can use instead of numbers ---------- */
export const SPOTS = SPOTS_JSON as unknown as Record<string, V3>;

/* ---------- pieces ---------- */
const House: React.FC<{p: V3; yaw: number; wall: string; roof: string; h?: number; porch?: boolean; win: number; snow?: string | null}> = ({p, yaw, wall, roof, h = 2.3, porch, win, snow}) => {
  const w = 3, d = 3;
  return (
    <group position={p} rotation={[0, yaw, 0]}>
      <mesh geometry={rb(w, h, d, 0.08)} position={[0, h / 2, 0]} castShadow receiveShadow><Mat c={wall} rough={0.85} /></mesh>
      <mesh geometry={pyramid(w * 0.82, 1.5)} position={[0, h + 0.72, 0]} castShadow><Mat c={snow ?? roof} rough={0.8} /></mesh>
      <mesh geometry={rb(0.38, 0.9, 0.38, 0.04)} position={[w * 0.24, h + 0.95, -d * 0.12]} castShadow><Mat c="#B5654A" /></mesh>
      <mesh geometry={rb(0.66, 1.2, 0.08, 0.04)} position={[-w * 0.2, 0.6 + (porch ? 0.2 : 0), d / 2 + 0.02]}><Mat c="#6B4A3A" /></mesh>
      <mesh geometry={rb(0.1, 0.1, 0.06, 0.03)} position={[-w * 0.2 + 0.2, 0.6 + (porch ? 0.2 : 0), d / 2 + 0.07]}><Mat c="#F3C64B" rough={0.3} /></mesh>
      {[w * 0.22, -w * 0.2].map((x, i) => (
        <group key={i} position={[x, i === 0 ? 1.25 : 1.95, d / 2 + 0.02]}>
          {i === 1 && h < 2.5 ? null : (
            <>
              <mesh geometry={rb(i === 0 ? 0.86 : 0.62, i === 0 ? 0.76 : 0.44, 0.06, 0.04)}><Mat c="#FFFFFF" /></mesh>
              <mesh geometry={rb(i === 0 ? 0.72 : 0.5, i === 0 ? 0.62 : 0.32, 0.08, 0.03)}><Mat c={win > 0.8 ? '#FFE9A8' : '#9FD8FF'} rough={0.25} glow={win > 0.8 ? '#FFC65A' : '#5AA9E6'} glowK={win} /></mesh>
            </>
          )}
        </group>
      ))}
      {porch ? (
        <group position={[-w * 0.2, 0, d / 2 + 0.75]}>
          <mesh geometry={rb(2.3, 0.2, 1.5, 0.04)} position={[0, 0.1, 0]} castShadow receiveShadow><Mat c="#E9DFCB" rough={0.9} /></mesh>
          <mesh geometry={rb(1.2, 0.1, 0.4, 0.03)} position={[0, 0.05, 0.92]} receiveShadow><Mat c="#D8CDB6" rough={0.9} /></mesh>
          <mesh geometry={rb(1.5, 0.1, 0.5, 0.04)} position={[0, 2.5, -0.52]} castShadow><Mat c={snow ?? roof} rough={0.8} /></mesh>
          <mesh geometry={rb(0.8, 0.03, 0.5, 0.01)} position={[0, 0.215, -0.35]}><Mat c="#B5654A" rough={0.95} /></mesh>
        </group>
      ) : null}
    </group>
  );
};

const Tree: React.FC<{p: V3; s?: number; c: string}> = ({p, s = 1, c}) => (
  <group position={p} scale={s}>
    <mesh geometry={cyl(0.16, 1.2)} position={[0, 0.6, 0]} castShadow><Mat c="#7A5239" /></mesh>
    <mesh geometry={rb(1.3, 1.0, 1.3, 0.22)} position={[0, 1.6, 0]} castShadow><Mat c={c} rough={0.9} /></mesh>
    <mesh geometry={rb(0.9, 0.8, 0.9, 0.2)} position={[0.08, 2.32, -0.05]} castShadow><Mat c={c} rough={0.9} /></mesh>
  </group>
);

const Lamp: React.FC<{p: V3; side: number; k: number}> = ({p, side, k}) => (
  <group position={p}>
    <mesh geometry={cyl(0.06, 2.6)} position={[0, 1.3, 0]} castShadow><Mat c="#3A3D46" /></mesh>
    <mesh geometry={rb(0.7, 0.08, 0.1, 0.03)} position={[side * 0.3, 2.6, 0]}><Mat c="#3A3D46" /></mesh>
    <mesh geometry={rb(0.3, 0.2, 0.3, 0.06)} position={[side * 0.6, 2.5, 0]}><Mat c="#FFF3C4" glow="#FFD96A" glowK={0.5 + k} /></mesh>
    {k > 1 ? <pointLight position={[side * 0.6, 2.3, 0]} color="#FFD98A" intensity={k * 5} distance={7} decay={1.6} /> : null}
  </group>
);

const Cloud: React.FC<{p: V3; s?: number; c: string}> = ({p, s = 1, c}) => (
  <group position={p} scale={s}>
    {([[0, 0, 0, 2.2, 0.8], [1.2, 0.25, 0.1, 1.5, 0.9], [-1.1, 0.15, -0.1, 1.4, 0.7]] as number[][]).map((v, i) => (
      <mesh key={i} geometry={rb(v[3], v[4], 1.0, 0.36)} position={[v[0], v[1], v[2]]}><meshBasicMaterial color={c} toneMapped={false} fog={false} /></mesh>
    ))}
  </group>
);

const Fence: React.FC<{p: V3; n: number}> = ({p, n}) => (
  <group position={p}>
    {Array.from({length: n}, (_, i) => (
      <mesh key={i} geometry={rb(0.1, 0.62, 0.3, 0.03)} position={[0, 0.31, i * 0.42]} castShadow><Mat c="#FFFFFF" /></mesh>
    ))}
    <mesh geometry={rb(0.06, 0.08, n * 0.42, 0.02)} position={[0, 0.42, (n - 1) * 0.21]}><Mat c="#F1EEE6" /></mesh>
  </group>
);

const clockTex = () =>
  canvasTex('clock', 256, 256, (x) => {
    x.fillStyle = '#FFFDF4'; x.beginPath(); x.arc(128, 128, 120, 0, Math.PI * 2); x.fill();
    x.lineWidth = 12; x.strokeStyle = '#2B2B33'; x.stroke();
    x.fillStyle = '#2B2B33';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.beginPath(); x.arc(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96, i % 3 === 0 ? 9 : 5, 0, Math.PI * 2); x.fill(); }
    x.lineCap = 'round';
    x.lineWidth = 13; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + 44, 128 - 34); x.stroke();
    x.lineWidth = 9; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 - 8, 128 - 84); x.stroke();
  });

const PASTEL = [['#FFD8A8', '#E8704F'], ['#BFE3FF', '#4B6CB7'], ['#FFF1B8', '#C0563F'], ['#D9C7FF', '#6D56B8'], ['#C9F2C7', '#D9793B'], ['#FFC9D6', '#8A4B6B']];

export const World: React.FC<{t: number; time: TimeOfDay; season: Season}> = ({t, time, season}) => {
  const T = TIME[time], S = SEASON[season];
  const snow = S.roofTint;
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -20]} receiveShadow geometry={plane(140, 140)}><Mat c={S.grass} rough={1} /></mesh>
      {/* street */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 1]} receiveShadow geometry={plane(3.6, 30)}><Mat c="#555963" rough={0.95} /></mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={rb(1.5, 0.12, 30, 0.03)} position={[s * 2.55, 0.06, 1]} receiveShadow><Mat c={snow ? '#E9EEF2' : '#D8D3C8'} rough={0.9} /></mesh>
      ))}
      {Array.from({length: 12}, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 14.6 - i * 2.4]} geometry={plane(0.16, 1.1)}><meshBasicMaterial color="#F4F1E6" toneMapped={false} /></mesh>
      ))}
      {/* the two homes, with porches, facing each other at z = 2 */}
      <House p={[-5.8, 0, 1.4]} yaw={Math.PI / 2} wall="#FFD8A8" roof="#E8704F" h={2.6} porch win={T.win} snow={snow} />
      <House p={[5.8, 0, 2.6]} yaw={-Math.PI / 2} wall="#BFE3FF" roof="#4B6CB7" h={2.6} porch win={T.win} snow={snow} />
      {/* neighbours along the street */}
      {[-9.5, -4.4, 7.2, 12.4].map((z, i) => {
        const a = PASTEL[(i + 2) % 6], b = PASTEL[(i + 4) % 6];
        return (
          <React.Fragment key={z}>
            <House p={[-5.8, 0, z]} yaw={Math.PI / 2} wall={a[0]} roof={a[1]} h={2.2 + (i % 3) * 0.3} win={T.win} snow={snow} />
            <House p={[5.8, 0, z + 0.9]} yaw={-Math.PI / 2} wall={b[0]} roof={b[1]} h={2.4 + ((i + 1) % 3) * 0.25} win={T.win} snow={snow} />
          </React.Fragment>
        );
      })}
      {[-11.5, -7, -1.4, 4.9, 10].map((z, i) => (
        <React.Fragment key={z}>
          <Tree p={[-3.75, 0, z]} s={0.95 + (i % 2) * 0.18} c={S.leaf[i % 2]} />
          <Tree p={[3.75, 0, z + 1.1]} s={1.05 - (i % 2) * 0.14} c={S.leaf[(i + 1) % 2]} />
          <Lamp p={[i % 2 ? 3.45 : -3.45, 0, z + 2.3]} side={i % 2 ? -1 : 1} k={T.lamp} />
        </React.Fragment>
      ))}
      <Fence p={[3.5, 0, -3.4]} n={5} />
      <Fence p={[-3.5, 0, 4.4]} n={5} />
      {/* the square */}
      <mesh geometry={rb(18, 0.1, 16, 0.04)} position={[0, 0.05, -21]} receiveShadow><Mat c={snow ? '#EEF2F5' : '#E9E1CF'} rough={0.95} /></mesh>
      {Array.from({length: 5}, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.105, -15 - i * 3]} geometry={plane(17.4, 0.08)}><meshBasicMaterial color="#D5CBB5" toneMapped={false} /></mesh>
      ))}
      <group position={[0, 0, -26.5]}>
        <mesh geometry={rb(2, 6.4, 2, 0.1)} position={[0, 3.2, 0]} castShadow receiveShadow><Mat c="#F3E3C3" rough={0.85} /></mesh>
        <mesh geometry={pyramid(1.75, 1.8)} position={[0, 7.3, 0]} castShadow><Mat c={snow ?? '#C0563F'} /></mesh>
        <mesh geometry={plane(1.5, 1.5)} position={[0, 5.4, 1.02]}><meshBasicMaterial map={clockTex()} transparent toneMapped={false} /></mesh>
        <mesh geometry={rb(0.9, 1.5, 0.1, 0.05)} position={[0, 0.75, 1.02]}><Mat c="#6B4A3A" /></mesh>
      </group>
      {/* podium */}
      <group position={[-3, 0.1, -20.6]}>
        <mesh geometry={rb(1.0, 1.15, 0.6, 0.06)} position={[0, 0.575, 0]} castShadow><Mat c="#8A5A3C" /></mesh>
        <mesh geometry={rb(1.14, 0.1, 0.74, 0.04)} position={[0, 1.18, 0]} castShadow><Mat c="#6B4A3A" /></mesh>
        <mesh geometry={rb(0.5, 0.5, 0.04, 0.05)} position={[0, 0.62, 0.31]}><Mat c="#F3C64B" rough={0.35} /></mesh>
      </group>
      {/* wedding arch */}
      <group position={[3.5, 0.1, -21.2]}>
        {[-1.3, 1.3].map((x) => (
          <mesh key={x} geometry={rb(0.18, 3.0, 0.18, 0.05)} position={[x, 1.5, 0]} castShadow><Mat c="#FFFFFF" /></mesh>
        ))}
        <mesh geometry={rb(3.0, 0.2, 0.22, 0.06)} position={[0, 3.0, 0]} castShadow><Mat c="#FFFFFF" /></mesh>
        {[-1.3, -0.65, 0, 0.65, 1.3].map((x, i) => (
          <mesh key={x} geometry={rb(0.42, 0.36, 0.36, 0.14)} position={[x, 3.14 - Math.abs(x) * 0.12, 0.05]} castShadow><Mat c={i % 2 ? '#F7A8C4' : '#FFD86B'} rough={0.8} /></mesh>
        ))}
      </group>
      {/* bench */}
      <group position={[-5.2, 0.1, -17]} rotation={[0, Math.PI / 2, 0]}>
        <mesh geometry={rb(1.8, 0.1, 0.5, 0.03)} position={[0, 0.42, 0]} castShadow><Mat c="#8A5A3C" /></mesh>
        <mesh geometry={rb(1.8, 0.5, 0.08, 0.03)} position={[0, 0.72, -0.24]} castShadow><Mat c="#8A5A3C" /></mesh>
        {[-0.75, 0.75].map((x) => <mesh key={x} geometry={rb(0.1, 0.42, 0.46, 0.02)} position={[x, 0.21, 0]}><Mat c="#3A3D46" /></mesh>)}
      </group>
      {/* houses and trees around the square */}
      {[-10, -5, 5, 10].map((x, i) => (
        <House key={x} p={[x, 0, -31.5]} yaw={0} wall={PASTEL[(i + 1) % 6][0]} roof={PASTEL[(i + 1) % 6][1]} h={2.4 + (i % 2) * 0.4} win={T.win} snow={snow} />
      ))}
      {[-17, -24].map((z, i) => (
        <React.Fragment key={z}>
          <House p={[-11.2, 0, z]} yaw={Math.PI / 2} wall={PASTEL[i][0]} roof={PASTEL[i][1]} win={T.win} snow={snow} />
          <House p={[11.2, 0, z - 1]} yaw={-Math.PI / 2} wall={PASTEL[i + 3][0]} roof={PASTEL[i + 3][1]} win={T.win} snow={snow} />
        </React.Fragment>
      ))}
      {([[-8, -14.2], [8, -14.2], [-8.4, -27.6], [8.4, -27.6], [-2.6, -28.2], [2.6, -28.2]] as number[][]).map((v, i) => (
        <Tree key={i} p={[v[0], 0, v[1]]} s={1.1 + (i % 3) * 0.1} c={S.leaf[i % 2]} />
      ))}
      {([[-7.6, -19], [7.6, -19], [-7.6, -24], [7.6, -24]] as number[][]).map((v, i) => <Lamp key={i} p={[v[0], 0.1, v[1]]} side={v[0] < 0 ? 1 : -1} k={T.lamp} />)}
      <Cloud p={[-9 + t * 0.12, 11, -40]} s={2.0} c={T.cloud} />
      <Cloud p={[9 + t * 0.09, 14, -52]} s={2.6} c={T.cloud} />
      <Cloud p={[1 + t * 0.07, 17, -60]} s={2.2} c={T.cloud} />
      <Cloud p={[-14 + t * 0.1, 9, 26]} s={2.0} c={T.cloud} />
    </>
  );
};
