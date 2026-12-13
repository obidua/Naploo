'use client';

import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import { buildScene, type HallInfo, type HallScene, type HallSeat } from '@/lib/hallScene';
import { MODEL_CREDIT } from '@/lib/hallCatalog';
import type { CameraView } from './Hall3DScene';
import h from './Hall3D.module.css';

const Scene = dynamic(() => import('./Hall3DScene'), {
  ssr: false,
  loading: () => <div className={h.loading}>Loading the 3D hall…</div>,
});

type Props = {
  seats: HallSeat[];
  hall: HallInfo;
  floor?: number;
  selectedIds: string[];
  onToggle?: (s: HallSeat) => void;
  /** Use this when the scene is already built (owner preview of unsaved changes). */
  scene?: HallScene;
  height?: number;
};

export default function Hall3D({ seats, hall, floor, selectedIds, onToggle, scene, height = 540 }: Props) {
  const [view, setView] = useState<CameraView>('angled');
  const [nonce, setNonce] = useState(0);
  const [labels, setLabels] = useState(true);
  const built = useMemo(() => scene ?? buildScene(seats, hall, floor ?? seats[0]?.floor ?? 1), [scene, seats, hall, floor]);
  const go = (v: CameraView) => { setView(v); setNonce((n) => n + 1); };

  return (
    <div className={h.wrap}>
      <div className={h.stage} style={{ height }} aria-label="3D hall view. Drag to turn, pinch or scroll to zoom, tap a pod to pick it.">
        <Scene scene={built} selectedIds={selectedIds} onToggle={onToggle} view={view} viewNonce={nonce} showLabels={labels} />
      </div>
      <div className={h.bar}>
        <span className={h.hint}>
          Hall {(built.W / 1000).toFixed(1)} m × {(built.D / 1000).toFixed(1)} m, drawn to scale. Drag to turn, pinch or scroll to zoom{onToggle ? ', tap a pod to pick it' : ''}.
        </span>
        <div className={h.btns}>
          <button type="button" className={view === 'angled' ? h.on : ''} onClick={() => go('angled')}>Angled</button>
          <button type="button" className={view === 'top' ? h.on : ''} onClick={() => go('top')}>Top</button>
          <button type="button" className={view === 'front' ? h.on : ''} onClick={() => go('front')}>Front</button>
          <button type="button" className={labels ? h.on : ''} onClick={() => setLabels((v) => !v)}>Names</button>
        </div>
      </div>
      {!built.hasPlan && built.pods.length > 0 && <p className={h.note}>The owner has not placed the pods yet, so they are shown in simple rows.</p>}
      <p className={h.credit}>{MODEL_CREDIT}</p>
    </div>
  );
}
