/**
 * One plain description of a hall floor, built from the pods and the saved plan.
 * The 2D plan, the 3D hall and the owner's canvas preview all draw from this, so they always agree.
 */
import { AMENITIES, AMENITY_KINDS, POD_LEN, POD_W, footprint, normaliseRotation } from './hallCatalog';

export type HallSeat = {
  id: string;
  row: string;
  col: number | null;
  deck: 'upper' | 'lower';
  label: string;
  podType: 'single' | 'double' | 'king';
  /** how many guests the pod takes (single 1, double 2, king 3 unless the owner set another number) */
  occupancy?: number;
  tag?: string | null;
  hourlyRate: number;
  floor: number;
  amenities: string[];
  status: 'available' | 'booked' | 'held' | 'blocked';
  holdUntil?: string;
};

export type HallInfo = {
  widthMm: number;
  depthMm: number;
  ceilingMm: number;
  entrySide: 'top' | 'bottom' | 'left' | 'right';
  objects: any[];
  floor?: number;
} | null;

export type ScenePod = {
  key: string;
  x: number;
  y: number;
  w: number;
  l: number;
  rot: number;
  podType: string;
  seats: HallSeat[]; // upper and lower bunk that share this footprint
  placed: boolean; // false = the owner has not positioned it yet, so it is laid out automatically
  name: string;
};

export type SceneAmenity = { id: string; kind: string; name: string; x: number; y: number; w: number; l: number; h: number; rot: number };

export type HallScene = {
  W: number;
  D: number;
  ceiling: number;
  entry: 'top' | 'bottom' | 'left' | 'right';
  pods: ScenePod[];
  amenities: SceneAmenity[];
  hasPlan: boolean; // at least one pod has a saved position
  floorKey: number;
};

const MARGIN = 1500;
const AISLE_X = 350;
const AISLE_Y = 1300;

export const podKey = (s: HallSeat) => (s.col != null ? `${s.floor}|${s.row}|${s.col}` : `${s.floor}|${s.row}|id:${s.id}`);

/**
 * Build the scene for one floor.
 * `seats` may hold every floor; only the chosen floor is used.
 * Objects saved without a floor number are treated as belonging to every floor (older layouts).
 */
export function buildScene(allSeats: HallSeat[], hall: HallInfo, floor: number): HallScene {
  const seats = allSeats.filter((s) => s.floor === floor);
  const objects: any[] = (hall?.objects || []).filter((o) => o && (o.kind === 'pod' || o.floor == null || o.floor === 0 || o.floor === floor));
  const savedByPod = new Map<string, any>();
  for (const o of objects) if (o.kind === 'pod' && o.refId) savedByPod.set(o.refId, o);

  // group bunks into footprints
  const groups = new Map<string, HallSeat[]>();
  for (const s of seats) groups.set(podKey(s), [...(groups.get(podKey(s)) || []), s]);

  const pods: ScenePod[] = [];
  const loose: ScenePod[] = [];
  for (const [key, list] of groups) {
    const saved = list.map((s) => savedByPod.get(s.id)).find(Boolean);
    const widest = list.reduce((a, s) => ((POD_W[s.podType] || POD_W.single) > (POD_W[a.podType] || POD_W.single) ? s : a), list[0]);
    // pods with no seat number are named from their set code (HD-13786), not a bare row letter
    const name = list[0].col != null ? `${list[0].row}${list[0].col}` : (list[0].label || list[0].row).replace(/^[A-Z]+-/, '').replace(/-[UL]$/, '');
    if (saved) {
      const rot = normaliseRotation(saved.rotation);
      const fp = footprint(widest.podType, rot);
      pods.push({ key, x: Number(saved.x) || 0, y: Number(saved.y) || 0, w: fp.w, l: fp.l, rot, podType: widest.podType, seats: list, placed: true, name });
    } else {
      const fp = footprint(widest.podType, 0);
      loose.push({ key, x: 0, y: 0, w: fp.w, l: fp.l, rot: 0, podType: widest.podType, seats: list, placed: false, name });
    }
  }

  // pods nobody has positioned yet: rows by name, left to right, below the placed ones
  if (loose.length) {
    const startY = pods.length ? Math.max(...pods.map((p) => p.y + p.l)) + AISLE_Y : MARGIN;
    const rowNames = [...new Set(loose.map((p) => p.seats[0].row))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    rowNames.forEach((r, ri) => {
      let cx = MARGIN;
      loose
        .filter((p) => p.seats[0].row === r)
        .sort((a, b) => (a.seats[0].col ?? 0) - (b.seats[0].col ?? 0))
        .forEach((p) => {
          p.x = cx;
          p.y = startY + ri * (POD_LEN + AISLE_Y);
          cx += p.w + AISLE_X;
          pods.push(p);
        });
    });
  }

  const amenities: SceneAmenity[] = [];
  for (const o of objects) {
    if (o.kind === 'pod' || !AMENITY_KINDS.includes(o.kind)) continue;
    const rot = normaliseRotation(o.rotation);
    const turned = rot === 90 || rot === 270;
    // saved size is the unturned size; the plan stores the footprint it already occupies
    const w = Number(o.wMm) || 1000;
    const l = Number(o.dMm) || 1000;
    amenities.push({ id: String(o.id), kind: o.kind, name: o.label || o.kind, x: Number(o.x) || 0, y: Number(o.y) || 0, w: turned ? l : w, l: turned ? w : l, h: Number(o.hMm) || 2400, rot });
  }

  // pods the owner placed stay inside the saved hall; only pods laid out automatically may push the walls out
  const edge = loose.length ? MARGIN : 0;
  const needW = pods.length ? Math.max(...pods.map((p) => p.x + p.w)) + edge : 0;
  const needD = pods.length ? Math.max(...pods.map((p) => p.y + p.l)) + edge : 0;
  const W = Math.max(hall?.widthMm || 0, needW, 3000);
  const D = Math.max(hall?.depthMm || 0, needD, 3000);

  return {
    W,
    D,
    ceiling: hall?.ceilingMm || 3000,
    entry: hall?.entrySide || 'bottom',
    pods,
    amenities,
    hasPlan: pods.some((p) => p.placed),
    floorKey: floor,
  };
}

export { AMENITIES };
