/**
 * Hall catalogue: real pod sizes, how a pod stands in the hall (horizontal or vertical),
 * which way its door faces, and which 3D model draws it.
 *
 * Copied and adapted from the BIDUA Pods floor planner (layoutObjects.ts, FloorPreview3D.tsx)
 * so the numbers and models are the same ones BIDUA ships.
 *
 * All sizes are millimetres. The plan origin is the top-left corner, y grows downward.
 */

// ── Pod footprints ────────────────────────────────────────────────────────────
export const POD_LEN = 2060; // length of every pod
export const POD_W: Record<string, number> = { single: 1140, double: 1580, king: 1950 }; // width by type
const POD_L: Record<string, number> = { single: POD_LEN, double: POD_LEN, king: POD_LEN }; // length by type
/** Length of one pod type: the owner's real size when set, else the standard 2060 mm. */
export const podLen = (podType: string) => POD_L[podType] || POD_LEN;
export type PodSizes = Record<'single' | 'double' | 'king', { lengthMm: number; widthMm: number }>;
export const STD_POD_SIZES: PodSizes = {
  single: { lengthMm: 2060, widthMm: 1140 },
  double: { lengthMm: 2060, widthMm: 1580 },
  king: { lengthMm: 2060, widthMm: 1950 },
};
/** Pods come from different makers, so each hotel sets its own sizes. Call this when a hotel's layout loads. */
export function applyPodSizes(sizes?: Partial<PodSizes> | null) {
  for (const k of ['single', 'double', 'king'] as const) {
    const w = Number(sizes?.[k]?.widthMm), l = Number(sizes?.[k]?.lengthMm);
    POD_W[k] = w >= 500 && w <= 4000 ? w : STD_POD_SIZES[k].widthMm;
    POD_L[k] = l >= 500 && l <= 4000 ? l : STD_POD_SIZES[k].lengthMm;
  }
}
export const POD_STACK_H = 2400; // a double-deck set (upper over lower)
export const LOWER_H = 1050;
export const UPPER_Z = 1300;
export const UPPER_H = 1000;

// ── Space in front of a pod door ──────────────────────────────────────────────
// A guest climbing down the ladder needs room to stand and walk out. The pod footprints above already
// include the ladder, so this is the free floor between the footprint edge and the next pod, fixture or wall.
export const MM_PER_FT = 304.8;
export const MIN_DOOR_CLEAR_MM = 762; // 2.5 ft: never closer than this
export const COMFORT_DOOR_CLEAR_MM = 914; // 3 ft: comfortable
export const toFeet = (mm: number) => mm / MM_PER_FT;
export const feetLabel = (mm: number) => `${toFeet(mm).toFixed(1)} ft`;

export type PodOrientation = 'vertical' | 'horizontal';
export type Rotation = 0 | 90 | 180 | 270;
export type DoorSide = 'up' | 'down' | 'left' | 'right';

/**
 * Vertical pod   = long side runs up and down the plan (door on the short end).
 * Horizontal pod = long side runs left to right (door on the long side).
 * The same pod, only turned. Matches the BIDUA planner (horizontal = door on long side).
 * Rotation 0 and 90 face the front (bottom of the plan); 180 and 270 face the back (top).
 */
export const orientationOf = (rot: number): PodOrientation => (rot === 90 || rot === 270 ? 'horizontal' : 'vertical');

/** Which side of the plan the pod door faces. */
export const doorSideOf = (rot: number): DoorSide => (rot === 180 || rot === 270 ? 'up' : 'down');

/** Rotation for an orientation and a door side. */
export const rotationFor = (o: PodOrientation, door: DoorSide): Rotation => (o === 'vertical' ? (door === 'up' ? 180 : 0) : door === 'up' ? 270 : 90);

export const normaliseRotation = (r: unknown): Rotation => {
  const n = ((Math.round(Number(r) / 90) * 90) % 360 + 360) % 360;
  return (n === 90 || n === 180 || n === 270 ? n : 0) as Rotation;
};

/** Footprint of a pod after it is turned. */
export const footprint = (podType: string, rot: number): { w: number; l: number } => {
  const w = POD_W[podType] || POD_W.single;
  const len = podLen(podType);
  return orientationOf(rot) === 'horizontal' ? { w: len, l: w } : { w, l: len };
};

// ── Pod models (BIDUA catalogue) ──────────────────────────────────────────────
export type PodModel = {
  type: string;
  name: string;
  podType: 'single' | 'double' | 'king';
  widthMm: number; // across the door end
  lengthMm: number;
  heightMm: number; // full set height
  levels: 1 | 2;
  glb: string; // used when the pod stands vertical
  glbHorizontal: string; // used when the pod stands horizontal
  image: string;
  color: string;
};

const GLB_H = '/models/flagship-horizontal.glb';
const GLB_V = '/models/flagship-vertical.glb';

export const POD_MODELS: PodModel[] = [
  { type: 'pod-abs-flagship-single', name: 'ABS Flagship Single', podType: 'single', widthMm: 1140, lengthMm: 2060, heightMm: POD_STACK_H, levels: 2, glb: GLB_V, glbHorizontal: GLB_H, image: '/hall-assets/abs-flagship-real.webp', color: '#7c3aed' },
  { type: 'pod-abs-flagship-double', name: 'ABS Flagship Double', podType: 'double', widthMm: 1580, lengthMm: 2060, heightMm: POD_STACK_H, levels: 2, glb: GLB_V, glbHorizontal: GLB_H, image: '/hall-assets/abs-flagship.webp', color: '#2563eb' },
  { type: 'pod-abs-flagship-king', name: 'ABS Flagship King', podType: 'king', widthMm: 1950, lengthMm: 2060, heightMm: POD_STACK_H, levels: 2, glb: GLB_V, glbHorizontal: GLB_H, image: '/hall-assets/galaxy.webp', color: '#0891b2' },
];

export const podModelFor = (podType: string): PodModel => POD_MODELS.find((m) => m.podType === podType) || POD_MODELS[0];

/** The GLB that matches how the pod is standing. */
export const podGlb = (podType: string, rot: number): string => {
  const m = podModelFor(podType);
  return orientationOf(rot) === 'horizontal' ? m.glbHorizontal : m.glb;
};

// ── Things other than pods ────────────────────────────────────────────────────
export type AmenityKind = 'reception' | 'washroom' | 'locker' | 'stairs' | 'lift' | 'door' | 'sofa' | 'table' | 'wall';

export type AmenityDef = {
  kind: AmenityKind;
  name: string;
  w: number;
  l: number;
  h: number;
  glb?: string;
  color: string;
};

export const AMENITIES: AmenityDef[] = [
  { kind: 'reception', name: 'Reception', w: 1800, l: 700, h: 1100, glb: '/models/reception_desk_proposal.glb', color: '#a16207' },
  { kind: 'washroom', name: 'Washroom', w: 1800, l: 1500, h: 2400, glb: '/models/bathroom.glb', color: '#0e7490' },
  { kind: 'locker', name: 'Lockers', w: 1500, l: 500, h: 1800, glb: '/models/sci-fi_locker.glb', color: '#475569' },
  { kind: 'stairs', name: 'Stairs', w: 1200, l: 2400, h: 3000, glb: '/models/stairs.glb', color: '#78716c' },
  { kind: 'lift', name: 'Lift', w: 1500, l: 1500, h: 2400, glb: '/models/lift.glb', color: '#64748b' },
  { kind: 'sofa', name: 'Sofa', w: 1500, l: 800, h: 850, glb: '/models/sofa.glb', color: '#9d174d' },
  { kind: 'table', name: 'Table', w: 1500, l: 800, h: 760, glb: '/models/modern_dining_table.glb', color: '#7c2d12' },
  { kind: 'door', name: 'Door', w: 1000, l: 200, h: 2100, glb: '/models/metal_door_2.glb', color: '#86198f' },
  { kind: 'wall', name: 'Partition wall', w: 2000, l: 100, h: 2100, color: '#334155' },
];

export const AMENITY_KINDS: string[] = AMENITIES.map((a) => a.kind);

export const amenityDef = (kind: string): AmenityDef | undefined => AMENITIES.find((a) => a.kind === kind);

// ── Colours by booking status (2D and 3D use the same ones) ───────────────────
export const STATUS_COLOR: Record<string, string> = {
  available: '#34d399',
  booked: '#f87171',
  held: '#fbbf24',
  blocked: '#9ca3af',
  selected: '#004d3b',
};

export const DRACO_PATH = '/draco/';

/** Credit line for the CC-BY models, shown under the 3D view. Full list: /models/ATTRIBUTION.json */
export const MODEL_CREDIT = '3D models: BIDUA Pods; furniture from Sketchfab creators under CC-BY 4.0.';

export const POD_TYPE_NAME: Record<string, string> = { single: 'Single', double: 'Double', king: 'King' };
export const podTypeName = (t: string) => POD_TYPE_NAME[t] || 'Single';
/** Guests a pod takes: the owner's number if set, otherwise by type. */
export const seatCapacity = (s: { podType: string; occupancy?: number }) => (s.occupancy && s.occupancy > 0 ? s.occupancy : ({ single: 1, double: 2, king: 3 } as Record<string, number>)[s.podType] || 1);
