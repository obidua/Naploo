'use client';

/**
 * The real 3D hall. Uses the BIDUA pod models (GLB) in the same place and the same turn as the plan.
 * Loaded on the client only (see Hall3D.tsx).
 */
import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Html, OrbitControls, useGLTF, Edges } from '@react-three/drei';
import { Box3, DoubleSide, Plane, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { HallScene, HallSeat, ScenePod, SceneAmenity } from '@/lib/hallScene';
import { DRACO_PATH, STATUS_COLOR, amenityDef, doorSideOf, orientationOf, podGlb, podModelFor, podTypeName, seatCapacity } from '@/lib/hallCatalog';

export type CameraView = 'angled' | 'top' | 'front';

type Props = {
  scene: HallScene;
  selectedIds: string[];
  onToggle?: (seat: HallSeat) => void;
  view: CameraView;
  viewNonce: number;
  showLabels?: boolean;
};

const M = (mm: number) => mm / 1000;

// ── Loading one GLB, fitted into a footprint ──────────────────────────────────
class GlbBoundary extends Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { /* the plain box below is shown instead */ }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

type Fit = { scale: [number, number, number]; offset: [number, number, number]; height: number };

function FittedGlb({ url, w, d, rotY, fitHeight, heightM, yScale = 1, cut, onFit }: { url: string; w: number; d: number; rotY: number; fitHeight?: boolean; heightM?: number; yScale?: number; cut?: number; onFit?: (f: Fit) => void }) {
  const gltf = useGLTF(url, DRACO_PATH);
  const object = useMemo<Object3D>(() => gltf.scene.clone(true), [gltf.scene]);
  const fit = useMemo<Fit>(() => {
    object.rotation.set(0, (rotY * Math.PI) / 180, 0);
    object.updateMatrixWorld(true);
    const box = new Box3().setFromObject(object);
    object.rotation.set(0, 0, 0);
    const size = new Vector3();
    const centre = new Vector3();
    box.getSize(size);
    box.getCenter(centre);
    const fx = size.x > 1e-6 ? w / size.x : 1;
    const fz = size.z > 1e-6 ? d / size.z : 1;
    const sy = (fitHeight ? (size.y > 1e-6 && heightM ? heightM / size.y : Math.min(fx, fz)) : Math.min(fx, fz)) * yScale;
    const full = size.y * sy;
    return { scale: [fx, sy, fz], offset: [-centre.x * fx, -box.min.y * sy + 0.003, -centre.z * fz], height: cut ? full * cut : full };
  }, [object, rotY, w, d, fitHeight, heightM, yScale, cut]);
  // Single-level pod: keep the real model and slice it through the middle, so only the lower capsule shows (no squashing).
  const cutY = cut ? fit.height + 0.003 : 0;
  useEffect(() => {
    if (!cut) return;
    const plane = new Plane(new Vector3(0, -1, 0), cutY);
    object.traverse((o: any) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const cloned = mats.map((m: any) => { const c = m.clone(); c.clippingPlanes = [plane]; c.side = DoubleSide; return c; });
      o.material = Array.isArray(o.material) ? cloned : cloned[0];
    });
  }, [object, cut, cutY]);
  useEffect(() => { onFit?.(fit); }, [fit, onFit]);
  return (
    <>
      <group position={fit.offset} rotation={[0, (rotY * Math.PI) / 180, 0]} scale={fit.scale}>
        <primitive object={object} />
      </group>
      {cut ? (
        <mesh position={[0, cutY, 0]}>
          <boxGeometry args={[w * 0.97, 0.02, d * 0.97]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
      ) : null}
    </>
  );
}

function PlainBox({ w, h, d, color, opacity = 1 }: { w: number; h: number; d: number; color: string; opacity?: number }) {
  return (
    <mesh position={[0, h / 2, 0]} castShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={color} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  );
}

// ── A pod: model + one clickable layer per bunk ───────────────────────────────
function Pod({ pod, selectedIds, onToggle, showLabels }: { pod: ScenePod; selectedIds: string[]; onToggle?: (s: HallSeat) => void; showLabels: boolean }) {
  const w = M(pod.w), d = M(pod.l);
  const cx = M(pod.x) + w / 2, cz = M(pod.y) + d / 2;
  const horizontal = orientationOf(pod.rot) === 'horizontal';
  const doorUp = doorSideOf(pod.rot) === 'up';
  // BIDUA models: the door faces +Z (the bottom of the plan) after this turn; flip for a door at the top.
  const rotY = (horizontal ? 0 : 180) + (doorUp ? 180 : 0);
  const upper = pod.seats.find((s) => s.deck === 'upper');
  const lower = pod.seats.find((s) => s.deck === 'lower');
  const doubleDeck = !!upper && !!lower;
  const model = podModelFor(pod.podType);
  const [fit, setFit] = useState<Fit | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const fallbackH = M(doubleDeck ? model.heightMm : 1300);
  const hM = fit?.height ?? fallbackH;
  const cut = doubleDeck ? undefined : 0.5; // single-capsule pod = the lower half of the double-deck model

  const layer = (seat: HallSeat | undefined, y0: number, y1: number) => {
    if (!seat) return null;
    const sel = selectedIds.includes(seat.id);
    const colour = sel ? STATUS_COLOR.selected : STATUS_COLOR[seat.status] || STATUS_COLOR.available;
    const inset = 0.02;
    return (
      <mesh
        key={seat.id}
        position={[0, (y0 + y1) / 2, 0]}
        onClick={(e) => { e.stopPropagation(); if (e.delta > 6) return; onToggle?.(seat); }}
        onPointerOver={(e) => { e.stopPropagation(); setHover(seat.id); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { setHover(null); document.body.style.cursor = ''; }}
      >
        <boxGeometry args={[w - inset, y1 - y0, d - inset]} />
        <meshStandardMaterial color={colour} transparent opacity={sel ? 0.7 : hover === seat.id ? 0.55 : 0.3} emissive={colour} emissiveIntensity={sel ? 0.6 : hover === seat.id ? 0.3 : 0.1} depthWrite={false} side={DoubleSide} />
        {(sel || hover === seat.id) && <Edges threshold={15} color={sel ? '#facc15' : '#ffffff'} />}
        {hover === seat.id && (
          <Html position={[0, (y1 - y0) / 2 + 0.25, 0]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#fff', background: 'rgba(15,23,42,.92)', padding: '4px 8px', borderRadius: 6, whiteSpace: 'nowrap' }}>
              {seat.label} · {podTypeName(seat.podType)} · {seat.deck === 'upper' ? 'Upper' : 'Lower'} bunk · up to {seatCapacity(seat)} guest{seatCapacity(seat) > 1 ? 's' : ''} · ₹{seat.hourlyRate}/hr · {sel ? 'Selected, tap to remove' : seat.status === 'available' ? 'Tap to pick' : seat.status === 'booked' ? 'Booked' : seat.status === 'held' ? 'Held by someone' : 'Not open'}
            </span>
          </Html>
        )}
      </mesh>
    );
  };

  const split = hM * 0.5;
  const url = podGlb(pod.podType, pod.rot);
  return (
    <group position={[cx, 0, cz]}>
      <GlbBoundary fallback={<PlainBox w={w} h={hM} d={d} color={model.color} opacity={0.85} />}>
        <Suspense fallback={<PlainBox w={w} h={hM} d={d} color="#d1d5db" opacity={0.7} />}>
          <FittedGlb url={url} w={w} d={d} rotY={rotY} cut={cut} onFit={setFit} />
        </Suspense>
      </GlbBoundary>
      {doubleDeck ? (
        <>
          {layer(lower, 0.02, split - 0.02)}
          {layer(upper, split + 0.02, hM)}
        </>
      ) : (
        layer(lower || upper, 0.02, hM)
      )}
      {(showLabels || pod.seats.some((x) => selectedIds.includes(x.id))) && (() => {
        const picked = pod.seats.filter((x) => selectedIds.includes(x.id));
        return (
          <Html position={[0, hM + 0.12, 0]} center zIndexRange={[picked.length ? 20 : 10, 0]} style={{ pointerEvents: 'none' }}>
            {picked.length ? (
              <span style={{ fontSize: 12, fontWeight: 800, color: '#fff', background: '#004d3b', border: '2px solid #facc15', padding: '2px 7px', borderRadius: 999, whiteSpace: 'nowrap' }}>✓ {picked.map((x) => x.label.replace(/-[UL]$/, '') + (doubleDeck ? (x.deck === 'upper' ? ' upper' : ' lower') : '')).join(', ')}</span>
            ) : (
              <span style={{ fontSize: 11, fontWeight: 700, color: '#0f172a', background: 'rgba(255,255,255,.85)', padding: '1px 5px', borderRadius: 4, whiteSpace: 'nowrap' }}>{pod.name}</span>
            )}
          </Html>
        );
      })()}
    </group>
  );
}

// ── Stairs, lift, desks and the rest ──────────────────────────────────────────
function Amenity({ a, showLabels }: { a: SceneAmenity; showLabels: boolean }) {
  const def = amenityDef(a.kind);
  const w = M(a.w), d = M(a.l), h = M(def?.h ?? a.h);
  const rotY = (a.rot === 90 ? 90 : a.rot === 180 ? 180 : a.rot === 270 ? 270 : 0);
  // models are fitted to the unturned footprint, then the whole group turns
  const turned = a.rot === 90 || a.rot === 270;
  const fw = turned ? d : w, fd = turned ? w : d;
  return (
    <group position={[M(a.x) + w / 2, 0, M(a.y) + d / 2]} rotation={[0, (-rotY * Math.PI) / 180, 0]}>
      {def?.glb ? (
        <GlbBoundary fallback={<PlainBox w={fw} h={h} d={fd} color={def.color} />}>
          <Suspense fallback={<PlainBox w={fw} h={h} d={fd} color="#d1d5db" opacity={0.6} />}>
            <FittedGlb url={def.glb} w={fw} d={fd} rotY={0} fitHeight heightM={h} />
          </Suspense>
        </GlbBoundary>
      ) : (
        <PlainBox w={fw} h={h} d={fd} color={def?.color || '#64748b'} />
      )}
      {showLabels && (
        <Html position={[0, h + 0.1, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <span style={{ fontSize: 10, fontWeight: 600, color: '#334155', background: 'rgba(255,255,255,.8)', padding: '1px 4px', borderRadius: 4, whiteSpace: 'nowrap' }}>{a.name}</span>
        </Html>
      )}
    </group>
  );
}

// ── Floor, walls and entrance ─────────────────────────────────────────────────
function Room({ scene }: { scene: HallScene }) {
  const W = M(scene.W), D = M(scene.D);
  const wallH = Math.min(M(scene.ceiling), 3);
  const t = 0.12;
  const wall = (pos: [number, number, number], size: [number, number, number], key: string) => (
    <mesh key={key} position={pos}>
      <boxGeometry args={size} />
      <meshStandardMaterial color="#cbd5e1" transparent opacity={0.28} depthWrite={false} />
    </mesh>
  );
  const entry = scene.entry;
  const doorW = 1.4;
  const doorPos: [number, number, number] = entry === 'top' ? [W / 2, 0.01, 0] : entry === 'left' ? [0, 0.01, D / 2] : entry === 'right' ? [W, 0.01, D / 2] : [W / 2, 0.01, D];
  const doorSize: [number, number] = entry === 'top' || entry === 'bottom' ? [doorW, 0.35] : [0.35, doorW];
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[W / 2, 0, D / 2]} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#f3efe4" />
      </mesh>
      <GridLines W={W} D={D} />
      {wall([W / 2, wallH / 2, -t / 2], [W + t * 2, wallH, t], 'n')}
      {wall([W / 2, wallH / 2, D + t / 2], [W + t * 2, wallH, t], 's')}
      {wall([-t / 2, wallH / 2, D / 2], [t, wallH, D], 'w')}
      {wall([W + t / 2, wallH / 2, D / 2], [t, wallH, D], 'e')}
      <mesh position={doorPos} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={doorSize} />
        <meshBasicMaterial color="#004d3b" />
      </mesh>
      <Html position={[doorPos[0], 0.2, doorPos[2]]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: '#fff', background: '#004d3b', padding: '1px 6px', borderRadius: 4 }}>Entrance</span>
      </Html>
    </group>
  );
}

// 1 m grid lines drawn as thin line segments
function GridLines({ W, D }: { W: number; D: number }) {
  const positions = useMemo(() => {
  const pts: number[] = [];
  for (let x = 1; x < W; x += 1) pts.push(x, 0.004, 0, x, 0.004, D);
  for (let z = 1; z < D; z += 1) pts.push(0, 0.004, z, W, 0.004, z);
  return new Float32Array(pts);
  }, [W, D]);
  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" array={positions} count={positions.length / 3} itemSize={3} />
      </bufferGeometry>
      <lineBasicMaterial color="#00000018" transparent opacity={0.12} />
    </lineSegments>
  );
}

// ── Camera ────────────────────────────────────────────────────────────────────
function Rig({ W, D, view, nonce, controls }: { W: number; D: number; view: CameraView; nonce: number; controls: React.MutableRefObject<any> }) {
  const { camera, invalidate, size } = useThree();
  // On a tall, narrow screen (a phone) the hall is wider than the view, so pull the camera back until the width fits.
  const aspect = size.width > 0 && size.height > 0 ? size.width / size.height : 1;
  useEffect(() => {
    const cx = W / 2, cz = D / 2;
    const span = Math.max(W, D);
    const target = new Vector3(cx, 0.6, cz);
    const narrow = aspect < 1.1 ? Math.min(2.4, 1.1 / Math.max(aspect, 0.4)) : 1;
    const dist = (span * 0.95 + 2.5) * narrow;
    if (view === 'top') camera.position.set(cx, dist * 1.25, cz + 0.001);
    else if (view === 'front') camera.position.set(cx, Math.max(2.2, span * 0.28), D + dist * 0.85);
    else camera.position.set(cx - dist * 0.45, dist * 0.82, cz + dist * 0.85);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    if (controls.current) { controls.current.target.copy(target); controls.current.update(); }
    invalidate();
  }, [W, D, view, nonce, camera, controls, invalidate, aspect]);
  return null;
}

export default function Hall3DScene({ scene, selectedIds, onToggle, view, viewNonce, showLabels = true }: Props) {
  const W = M(scene.W), D = M(scene.D);
  const controls = useRef<any>(null);
  const span = Math.max(W, D);
  return (
    <Canvas
      frameloop="demand"
      gl={{ localClippingEnabled: true }}
      dpr={[1, 1.75]}
      camera={{ fov: 42, near: 0.1, far: 400, position: [W / 2, span, D + span] }}
      style={{ touchAction: 'none' }}
      onPointerMissed={() => { document.body.style.cursor = ''; }}
    >
      <color attach="background" args={['#eef2ef']} />
      <ambientLight intensity={0.9} />
      <hemisphereLight args={['#ffffff', '#cbd5e1', 0.55]} />
      <directionalLight position={[W * 0.2, span * 1.4, D * 0.3]} intensity={0.9} />
      <Room scene={scene} />
      {scene.amenities.map((a) => <Amenity key={a.id} a={a} showLabels={showLabels} />)}
      {scene.pods.map((p) => <Pod key={p.key} pod={p} selectedIds={selectedIds} onToggle={onToggle} showLabels={showLabels} />)}
      <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.12} maxPolarAngle={Math.PI / 2.05} minDistance={2} maxDistance={span * 3 + 10} />
      <Rig W={W} D={D} view={view} nonce={viewNonce} controls={controls} />
    </Canvas>
  );
}
