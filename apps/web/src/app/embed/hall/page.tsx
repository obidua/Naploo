'use client';

/**
 * The hall plan on its own, for the mobile app's web view. No header, footer or menu.
 * Query: hotelId, checkIn, checkOut (ISO), view = plan | 3d | map, selected = comma separated pod ids, floor, max.
 * Each time the guest picks or drops a pod, the page tells the app: { type: 'select', ids: [...] }.
 */
import { Suspense, useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import HallSeatMap, { type HallSeat } from '@/components/pods/HallSeatMap';

function Embed() {
  const q = useSearchParams();
  const hotelId = q.get('hotelId') || '';
  const checkIn = q.get('checkIn') || new Date().toISOString();
  const checkOut = q.get('checkOut') || new Date(Date.now() + 3600000).toISOString();
  const view = (['plan', '3d', 'map'].includes(q.get('view') || '') ? q.get('view') : 'plan') as 'plan' | '3d' | 'map';
  const floor = q.get('floor') ? Number(q.get('floor')) : undefined;
  const max = Math.min(20, Math.max(1, Number(q.get('max')) || 8));
  const initial = useMemo(() => (q.get('selected') || '').split(',').filter(Boolean), [q]);
  const [ids, setIds] = useState<string[]>(initial);

  const onChange = useCallback((list: HallSeat[]) => {
    const next = list.map((s) => s.id);
    setIds(next);
    try {
      (window as any).ReactNativeWebView?.postMessage(JSON.stringify({ type: 'select', ids: next }));
    } catch { /* not inside the app */ }
  }, []);

  if (!hotelId) return <p style={{ padding: 16, fontFamily: 'sans-serif' }}>Missing hotel.</p>;
  return (
    <div style={{ padding: 8, background: '#fff', minHeight: '100vh' }}>
      <HallSeatMap hotelId={hotelId} checkInISO={checkIn} checkOutISO={checkOut} selectedIds={ids} onChange={onChange} maxSeats={max} view={view} initialFloor={floor} stageHeight={Math.max(300, Math.round((typeof window !== 'undefined' ? window.innerHeight : 600) * 0.62))} />
    </div>
  );
}

export default function EmbedHallPage() {
  return (
    <Suspense fallback={null}>
      <Embed />
    </Suspense>
  );
}
