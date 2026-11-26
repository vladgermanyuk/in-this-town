// A blocky person. Our own design: rounded boxes, a canvas face, simple hats. No lip sync by design.
import React from 'react';
import * as THREE from 'three';
import {FONT, Mat, canvasTex, cyl, plane, rb} from './world';

export type Mood = 'happy' | 'shock' | 'flat' | 'sad' | 'love' | 'angry' | 'sleep';
export type Hat = 'none' | 'cap' | 'tophat' | 'hood' | 'veil' | 'beanie' | 'crown' | 'bow';
export type Hair = 'short' | 'long' | 'bun' | 'none';
export type Look = {skin: string; shirt: string; pants: string; hair: string; shoes?: string; hairStyle?: Hair; hat?: Hat; hatColor?: string; scale?: number; tie?: string};

export type Pose = {
  x: number; y: number; z: number;
  yaw: number; // 0 = facing +z
  tilt: number; // whole body pitch about the feet; negative = falls on the back
  walk: number; amp: number;
  headYaw: number; headPitch: number;
  armL: number | null; armR: number | null; // null = swing with the walk; -1.57 = forward, -2.9 = up
  armLz: number; armRz: number; // spread outwards
  sit: number; // 0..1
  mood: Mood;
};

const faceTex = (mood: Mood) =>
  canvasTex(`face-${mood}`, 256, 256, (x) => {
    const ink = '#1B1B22';
    x.lineCap = 'round'; x.lineJoin = 'round';
    const eye = (cx: number) => {
      if (mood === 'sleep') { x.strokeStyle = ink; x.lineWidth = 12; x.beginPath(); x.arc(cx, 92, 20, 0.1 * Math.PI, 0.9 * Math.PI); x.stroke(); return; }
      if (mood === 'love') {
        x.fillStyle = '#F2557A'; x.beginPath();
        x.moveTo(cx, 124); x.bezierCurveTo(cx - 46, 92, cx - 24, 52, cx, 78); x.bezierCurveTo(cx + 24, 52, cx + 46, 92, cx, 124); x.fill();
        return;
      }
      const h = mood === 'shock' ? 64 : mood === 'sad' ? 42 : 48;
      x.fillStyle = ink; x.beginPath(); x.roundRect(cx - 18, mood === 'sad' ? 80 : 70, 36, h, 17); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + 6, mood === 'sad' ? 94 : 86, 7.5, 0, Math.PI * 2); x.fill();
    };
    eye(82); eye(174);
    x.lineWidth = 12; x.strokeStyle = ink; x.fillStyle = ink;
    if (mood === 'angry' || mood === 'sad') {
      const s = mood === 'angry' ? 1 : -1;
      x.lineWidth = 11;
      x.beginPath(); x.moveTo(56, 56 - 12 * s); x.lineTo(108, 56 + 10 * s); x.stroke();
      x.beginPath(); x.moveTo(200, 56 - 12 * s); x.lineTo(148, 56 + 10 * s); x.stroke();
      x.lineWidth = 12;
    }
    if (mood === 'happy' || mood === 'love') { x.beginPath(); x.arc(128, 150, 46, 0.18 * Math.PI, 0.82 * Math.PI); x.stroke(); }
    else if (mood === 'shock') { x.beginPath(); x.ellipse(128, 196, 21, 27, 0, 0, Math.PI * 2); x.fill(); }
    else if (mood === 'sad' || mood === 'angry') { x.beginPath(); x.arc(128, 226, 40, 1.22 * Math.PI, 1.78 * Math.PI); x.stroke(); }
    else { x.beginPath(); x.moveTo(100, 190); x.lineTo(156, 190); x.stroke(); }
  });

const HatMesh: React.FC<{hat: Hat; c: string}> = ({hat, c}) => {
  if (hat === 'cap') return (
    <>
      <mesh geometry={rb(0.62, 0.22, 0.58, 0.1)} position={[0, 0.24, -0.01]} castShadow><Mat c={c} /></mesh>
      <mesh geometry={rb(0.5, 0.06, 0.3, 0.03)} position={[0, 0.17, 0.38]} castShadow><Mat c={c} /></mesh>
    </>
  );
  if (hat === 'tophat') return (
    <>
      <mesh geometry={cyl(0.4, 0.06, 20)} position={[0, 0.29, 0]} castShadow><Mat c={c} /></mesh>
      <mesh geometry={cyl(0.25, 0.5, 20)} position={[0, 0.56, 0]} castShadow><Mat c={c} /></mesh>
      <mesh geometry={cyl(0.256, 0.1, 20)} position={[0, 0.37, 0]}><Mat c="#C0392B" /></mesh>
    </>
  );
  if (hat === 'hood') return (
    <>
      <mesh geometry={rb(0.68, 0.3, 0.62, 0.12)} position={[0, 0.2, -0.02]} castShadow><Mat c={c} /></mesh>
      <mesh geometry={rb(0.68, 0.6, 0.2, 0.09)} position={[0, -0.02, -0.24]} castShadow><Mat c={c} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} geometry={rb(0.1, 0.56, 0.5, 0.05)} position={[s * 0.3, -0.03, -0.02]} castShadow><Mat c={c} /></mesh>)}
    </>
  );
  if (hat === 'veil') return (
    <>
      <mesh geometry={rb(0.62, 0.12, 0.58, 0.06)} position={[0, 0.28, -0.02]}><Mat c={c} /></mesh>
      <mesh geometry={rb(0.7, 1.0, 0.08, 0.04)} position={[0, -0.2, -0.3]} castShadow><meshStandardMaterial color={c} roughness={0.9} transparent opacity={0.85} /></mesh>
    </>
  );
  if (hat === 'beanie') return (
    <>
      <mesh geometry={rb(0.62, 0.3, 0.58, 0.14)} position={[0, 0.25, -0.01]} castShadow><Mat c={c} rough={0.95} /></mesh>
      <mesh geometry={rb(0.16, 0.16, 0.16, 0.08)} position={[0, 0.46, 0]}><Mat c="#FFFFFF" rough={0.95} /></mesh>
    </>
  );
  if (hat === 'crown') return (
    <>
      <mesh geometry={cyl(0.27, 0.16, 20)} position={[0, 0.34, 0]} castShadow><Mat c={c} rough={0.3} /></mesh>
      {[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2; return <mesh key={i} geometry={rb(0.1, 0.16, 0.1, 0.03)} position={[Math.sin(a) * 0.24, 0.48, Math.cos(a) * 0.24]}><Mat c={c} rough={0.3} /></mesh>; })}
    </>
  );
  return null;
};

export const Person: React.FC<{pose: Pose; look: Look}> = ({pose, look}) => {
  const s = Math.sin(pose.walk) * 0.75 * pose.amp;
  const bob = Math.abs(Math.cos(pose.walk)) * 0.045 * pose.amp;
  const shoes = look.shoes ?? '#2B2B33';
  const sc = look.scale ?? 1;
  const sit = pose.sit;
  const legRot = (r: number) => r * (1 - sit) - 1.5 * sit;
  const leg = (side: number, rot: number) => (
    <group position={[side * 0.155, 0.64, 0]} rotation={[legRot(rot), 0, 0]}>
      <mesh geometry={rb(0.28, 0.56, 0.28, 0.05)} position={[0, -0.26, 0]} castShadow><Mat c={look.pants} /></mesh>
      <mesh geometry={rb(0.3, 0.14, 0.36, 0.05)} position={[0, -0.57, 0.035]} castShadow><Mat c={shoes} /></mesh>
    </group>
  );
  const arm = (side: number, swing: number, fixed: number | null, spread: number) => (
    <group position={[side * 0.43, 1.22, 0]} rotation={[fixed ?? swing, 0, side * (0.07 + spread)]}>
      <mesh geometry={rb(0.21, 0.42, 0.23, 0.05)} position={[0, -0.17, 0]} castShadow><Mat c={look.shirt} /></mesh>
      <mesh geometry={rb(0.2, 0.2, 0.22, 0.06)} position={[0, -0.46, 0]} castShadow><Mat c={look.skin} /></mesh>
    </group>
  );
  const hair = look.hairStyle ?? 'short';
  const hat = look.hat ?? 'none';
  const showHair = hair !== 'none' && hat !== 'hood';
  return (
    <group position={[pose.x, pose.y + bob * sc - sit * 0.3 * sc, pose.z]} rotation={[0, pose.yaw, 0]} scale={sc}>
      <group rotation={[pose.tilt, 0, 0]}>
        {leg(-1, s)}
        {leg(1, -s)}
        <mesh geometry={rb(0.64, 0.64, 0.36, 0.07)} position={[0, 0.95, 0]} castShadow><Mat c={look.shirt} /></mesh>
        {look.tie ? <mesh geometry={rb(0.26, 0.12, 0.06, 0.03)} position={[0, 1.18, 0.19]}><Mat c={look.tie} /></mesh> : null}
        {arm(-1, -s * 0.9, pose.armL, pose.armLz)}
        {arm(1, s * 0.9, pose.armR, pose.armRz)}
        <group position={[0, 1.55, 0]} rotation={[pose.headPitch, pose.headYaw, 0]}>
          <mesh geometry={rb(0.56, 0.52, 0.52, 0.12)} castShadow><Mat c={look.skin} rough={0.7} /></mesh>
          <mesh geometry={plane(0.46, 0.46)} position={[0, -0.005, 0.262]}>
            <meshBasicMaterial map={faceTex(pose.mood)} transparent toneMapped={false} />
          </mesh>
          {showHair ? (
            <>
              <mesh geometry={rb(0.6, 0.2, 0.56, 0.09)} position={[0, 0.22, -0.01]} castShadow><Mat c={look.hair} rough={0.8} /></mesh>
              <mesh geometry={rb(0.6, hair === 'long' ? 0.78 : 0.34, 0.16, 0.07)} position={[0, hair === 'long' ? -0.13 : 0.07, -0.23]} castShadow><Mat c={look.hair} rough={0.8} /></mesh>
              {hair === 'long' ? [-1, 1].map((d) => <mesh key={d} geometry={rb(0.1, 0.62, 0.36, 0.05)} position={[d * 0.29, -0.06, -0.08]} castShadow><Mat c={look.hair} rough={0.8} /></mesh>) : null}
              {hair === 'bun' ? <mesh geometry={rb(0.26, 0.24, 0.26, 0.1)} position={[0, 0.4, -0.12]} castShadow><Mat c={look.hair} rough={0.8} /></mesh> : null}
            </>
          ) : null}
          <HatMesh hat={hat} c={look.hatColor ?? '#D94B3F'} />
        </group>
      </group>
    </group>
  );
};

/* the floating badge over a head: the town's rule made visible */
const badgeTex = (text: string, off: boolean) =>
  canvasTex(`badge-${text}-${off}`, 256, 256, (x) => {
    x.fillStyle = off ? '#9AA0A8' : '#FFFFFF';
    x.strokeStyle = off ? '#6C727A' : '#1B1B22';
    x.lineWidth = 14; x.lineJoin = 'round';
    x.beginPath(); x.roundRect(30, 22, 196, 168, 56); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(104, 186); x.lineTo(128, 236); x.lineTo(152, 186); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = off ? '#9AA0A8' : '#FFFFFF'; x.fillRect(100, 170, 56, 22);
    x.fillStyle = off ? '#5A6068' : '#1B1B22';
    const size = text.length <= 1 ? 132 : text.length <= 2 ? 104 : text.length <= 4 ? 70 : 46;
    x.font = `900 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 128, 108);
  });

export const Badge: React.FC<{p: [number, number, number]; text: string; off: boolean; scale?: number}> = ({p, text, off, scale = 1}) => (
  <sprite position={p} scale={[0.62 * scale, 0.62 * scale, 1]}>
    <spriteMaterial map={badgeTex(text, off)} transparent depthWrite={false} toneMapped={false} fog={false} opacity={off ? 0.85 : 1} />
  </sprite>
);

export const mkSprite = (key: string, draw: (x: CanvasRenderingContext2D) => void) => canvasTex(key, 256, 256, draw);
export type {THREE};
