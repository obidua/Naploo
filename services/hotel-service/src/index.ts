import { Elysia, t } from 'elysia';
import { cors } from '@elysiajs/cors';
import { swagger } from '@elysiajs/swagger';
import { db } from '@naploo/db';
import { partners, rooms, podSets, pods } from '@naploo/db/schema';
import { eq, and, inArray, or, sql } from 'drizzle-orm';
import { publicRows, withRealReviews } from '../../_shared/publicListing';

// ─── Helpers ──────────────────────────────────────────────────
// Columns like amenities/images are stored as jsonb but were seeded as
// JSON strings (sometimes double-encoded). Parse defensively.
function parseJson<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (Array.isArray(value) || (typeof value === 'object')) return value as T;
  if (typeof value === 'string') {
    try {
      let parsed = JSON.parse(value);
      if (typeof parsed === 'string') parsed = JSON.parse(parsed);
      return parsed as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

const num = (v: unknown): number | null => (v == null || v === '' ? null : Number(v));

function shapePodCatalogue(row: any) {
  return {
    id: row.id,
    key: row.catalogue_key,
    series: row.series,
    name: row.name,
    code: row.code,
    podType: row.pod_type,
    layout: row.layout,
    occupancy: Number(row.occupancy),
    dimensions: row.dimensions,
    material: row.material,
    basePrice: Number(row.base_price),
    setPrice: Number(row.set_price),
    isActive: row.is_active,
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function shapeHotel(p: any) {
  return {
    id: p.id,
    userId: p.userId,
    businessName: p.businessName,
    businessType: p.businessType,
    partnershipModel: p.partnershipModel,
    description: p.description,
    address: p.address,
    city: p.city,
    state: p.state,
    pincode: p.pincode,
    latitude: num(p.latitude),
    longitude: num(p.longitude),
    contactPerson: p.contactPerson,
    contactPhone: p.contactPhone,
    contactEmail: p.contactEmail,
    amenities: parseJson<string[]>(p.amenities, []),
    images: parseJson<string[]>(p.images, []),
    rating: num(p.rating) ?? 0,
    totalReviews: p.totalReviews ?? 0,
    status: p.status,
    createdAt: p.createdAt,
  };
}

function shapeRoom(r: any) {
  return {
    id: r.id,
    partnerId: r.partnerId,
    roomNumber: r.roomNumber,
    name: r.name,
    roomType: r.roomType,
    floor: r.floor,
    maxGuests: r.maxGuests,
    bedType: r.bedType,
    numBeds: r.numBeds,
    areaSqFt: r.areaSqFt,
    dailyRate: num(r.dailyRate) ?? 0,
    weeklyRate: num(r.weeklyRate),
    extraGuestCharge: num(r.extraGuestCharge) ?? 0,
    status: r.status,
    isActive: r.isActive,
    amenities: parseJson<string[]>(r.amenities, []),
    images: parseJson<string[]>(r.images, []),
    description: r.description,
    checkInTime: r.checkInTime,
    checkOutTime: r.checkOutTime,
  };
}

function shapePodSet(ps: any, podList: any[]) {
  const setPods = podList.filter((p) => p.podSetId === ps.id);
  return {
    id: ps.id,
    partnerId: ps.partnerId,
    ownerId: ps.ownerId,
    ownership: ps.ownership,
    floor: ps.floor,
    section: ps.section,
    setNumber: ps.setNumber,
    hourlyRate: num(ps.hourlyRate) ?? 0,
    isActive: ps.isActive,
    pods: setPods.map((p) => ({
      id: p.id,
      partnerId: p.partnerId,
      podSetId: p.podSetId,
      podNumber: p.podNumber,
      displayName: p.displayName,
      position: p.position,
      podType: p.podType,
      maxOccupancy: p.maxOccupancy ?? (p.podType === 'double' ? 2 : p.podType === 'king' ? 3 : 1),
      dimensions: p.dimensions,
      hourlyRate: num(p.hourlyRate) ?? num(ps.hourlyRate) ?? 0,
      isStandalone: !!p.isStandalone,
      status: p.status,
      features: {
        hasAC: p.hasAC,
        hasTV: p.hasTV,
        hasCharger: p.hasCharger,
        hasLight: p.hasLight,
        hasVentilation: p.hasVentilation,
      },
    })),
  };
}

function shapeStandalonePod(p: any) {
  return {
    id: p.id,
    partnerId: p.partnerId,
    podSetId: p.podSetId,
    podNumber: p.podNumber,
    displayName: p.displayName,
    position: p.position,
    podType: p.podType,
    maxOccupancy: p.maxOccupancy ?? (p.podType === 'double' ? 2 : p.podType === 'king' ? 3 : 1),
    dimensions: p.dimensions,
    hourlyRate: num(p.hourlyRate) ?? 0,
    isStandalone: !!p.isStandalone,
    status: p.status,
    features: {
      hasAC: p.hasAC,
      hasTV: p.hasTV,
      hasCharger: p.hasCharger,
      hasLight: p.hasLight,
      hasVentilation: p.hasVentilation,
    },
  };
}

const occupancyForType = (type?: string, override?: number) => {
  if (override && override > 0) return override;
  if (type === 'king') return 3;
  if (type === 'double') return 2;
  return 1;
};

const autoPodNumber = (prefix: string, suffix: string) => `${prefix}-${suffix}`;


// ─── Ownership guard ───────────────────────────────────────────
// The gateway puts the verified user id/role in x-user-id / x-user-role. A partner may only touch
// their own property; admins may touch any.
async function ownsPartner(headers: Record<string, unknown>, partnerId: string | null | undefined): Promise<boolean> {
  const uid = headers['x-user-id'] as string | undefined;
  const role = headers['x-user-role'] as string | undefined;
  if (!uid || !partnerId) return false;
  if (role === 'admin' || role === 'super_admin') return true;
  const [mine] = await db.select({ id: partners.id }).from(partners).where(and(eq(partners.userId, uid), eq(partners.id, partnerId)));
  return !!mine;
}

// ─── Hall layout (real hall dimensions + where each pod sits) ──────────────────
const HALL_KINDS = ['podset', 'pod', 'reception', 'washroom', 'door', 'locker', 'sofa', 'table', 'wall', 'stairs', 'lift'] as const;
const HALL_SIDES = ['top', 'bottom', 'left', 'right'] as const;
const clampInt = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
function shapeHall(r: any) {
  if (!r) return null;
  return {
    widthMm: r.width_mm,
    depthMm: r.depth_mm,
    ceilingMm: r.ceiling_mm,
    entrySide: r.entry_side,
    objects: parseJson<any[]>(r.objects, []),
    floor: r.floor ?? 1,
    updatedAt: r.updated_at,
  };
}
// Every floor has its own hall. `hall` is the first floor (what older apps read), `halls` is all of them by floor number.
const STD_POD_SIZES = {
  single: { lengthMm: 2060, widthMm: 1140 },
  double: { lengthMm: 2060, widthMm: 1580 },
  king: { lengthMm: 2060, widthMm: 1950 },
};
// The owner's real pod sizes, falling back to the standard ones for any type not set.
async function loadPodSizes(partnerId: string) {
  let saved: any = {};
  try {
    const r: any = await db.execute(sql`SELECT pod_sizes FROM partners WHERE id = ${partnerId}`);
    saved = parseJson<any>((r.rows ?? r)[0]?.pod_sizes, {}) || {};
  } catch { /* column not there yet: standard sizes */ }
  const out: Record<string, { lengthMm: number; widthMm: number }> = {};
  for (const k of ['single', 'double', 'king'] as const) {
    out[k] = {
      lengthMm: clampInt(saved?.[k]?.lengthMm, 500, 4000, STD_POD_SIZES[k].lengthMm),
      widthMm: clampInt(saved?.[k]?.widthMm, 500, 4000, STD_POD_SIZES[k].widthMm),
    };
  }
  return out;
}
// Pod numbering skips every number that contains 13 unless the owner switched it on.
async function loadAllow13(partnerId: string) {
  try {
    const r: any = await db.execute(sql`SELECT allow_number_13 FROM partners WHERE id = ${partnerId}`);
    return (r.rows ?? r)[0]?.allow_number_13 === true;
  } catch { return false; }
}
async function loadHalls(partnerId: string) {
  const r: any = await db.execute(sql`SELECT * FROM hall_layouts WHERE partner_id = ${partnerId} ORDER BY floor`);
  const rows: any[] = r.rows ?? r;
  const halls: Record<string, ReturnType<typeof shapeHall>> = {};
  for (const row of rows) halls[String(row.floor ?? 1)] = shapeHall(row);
  const first = rows[0] ? shapeHall(rows.find((x) => (x.floor ?? 1) === 1) ?? rows[0]) : null;
  return { hall: first, halls, podSizes: await loadPodSizes(partnerId), numbering: { allow13: await loadAllow13(partnerId) } };
}
async function loadHall(partnerId: string) {
  return (await loadHalls(partnerId)).hall;
}

// ─── Space in front of a pod door ───────────────────────────────────────────────
// A guest climbing down the ladder needs room to stand and walk out: at least 2.5 ft (762 mm) of free floor in front of
// the door, measured from the pod footprint (which already includes the ladder) to the next pod, fixture or wall.
const MIN_DOOR_CLEAR_MM = 762;
type HallRect = { key: string; x: number; y: number; w: number; l: number };
function doorClearanceProblems(objs: any[], W: number, D: number) {
  const rects: (HallRect & { door: 'up' | 'down'; isPod: boolean; refIds: string[]; names: Set<string> })[] = [];
  for (const o of objs) {
    if (!o || o.kind === 'door') continue;
    const rot = Number(o.rotation) || 0;
    const turned = rot === 90 || rot === 270;
    const w = turned ? o.dMm : o.wMm, l = turned ? o.wMm : o.dMm;
    const key = `${o.x}|${o.y}|${w}|${l}`;
    let r = rects.find((q) => q.key === key);
    if (!r) { r = { key, x: o.x, y: o.y, w, l, door: rot === 180 || rot === 270 ? 'up' : 'down', isPod: false, refIds: [], names: new Set() }; rects.push(r); }
    if (o.kind === 'pod') {
      r.isPod = true;
      if (o.refId) r.refIds.push(o.refId);
      if (o.label) r.names.add(String(o.label).replace(/-[UL]$/, ''));
    }
  }
  const bad: { refIds: string[]; names: string[]; mm: number }[] = [];
  for (const r of rects) {
    if (!r.isPod) continue;
    const others = rects.filter((q) => q.key !== r.key);
    const hOverlap = (q: HallRect) => r.x < q.x + q.w && r.x + r.w > q.x;
    let mm: number;
    if (r.door === 'up') {
      const hit = others.filter((q) => hOverlap(q) && q.y + q.l <= r.y).sort((a, b) => b.y + b.l - (a.y + a.l))[0];
      mm = hit ? r.y - (hit.y + hit.l) : r.y;
    } else {
      const hit = others.filter((q) => hOverlap(q) && q.y >= r.y + r.l).sort((a, b) => a.y - b.y)[0];
      mm = hit ? hit.y - (r.y + r.l) : D - (r.y + r.l);
    }
    if (mm < MIN_DOOR_CLEAR_MM) bad.push({ refIds: r.refIds, names: [...r.names], mm });
  }
  return bad;
}

const FORBIDDEN = { success: false, message: 'You can only manage your own property' };

const app = new Elysia()
  .use(cors({ origin: true, credentials: true }))
  .use(
    swagger({
      path: '/swagger',
      documentation: {
        info: { title: 'Naploo Hotel Service', version: '1.0.0', description: 'Hotels, rooms & pods inventory + partner management' },
      },
    })
  )

  .get('/health', () => ({ status: 'healthy', service: 'hotel-service', timestamp: new Date().toISOString() }))

  .get('/pod-catalogue', async () => {
    const rows = await db.execute(sql`
      SELECT * FROM pod_catalogue
      WHERE is_active = TRUE
      ORDER BY sort_order ASC, series ASC, name ASC
    `);
    return { success: true, models: (rows as any[]).map(shapePodCatalogue) };
  })

  // ─── List hotels (customer-facing) ──────────────────────────
  .get(
    '/hotels',
    async ({ query }) => {
      const conds = [eq(partners.status, 'active')];
      if (query.city) conds.push(eq(partners.city, query.city));
      if (query.type) conds.push(eq(partners.businessType, query.type as 'hotel' | 'homestay'));

      const rows = await publicRows(db, await db.select().from(partners).where(and(...conds)));
      const ids = rows.map((r) => r.id);

      const allRooms = ids.length ? await db.select().from(rooms).where(inArray(rooms.partnerId, ids)) : [];
      const allSets = ids.length ? await db.select().from(podSets).where(inArray(podSets.partnerId, ids)) : [];
      const allPods = ids.length ? await db.select().from(pods).where(inArray(pods.partnerId, ids)) : [];

      const data = rows.map((p) => {
        const pRooms = allRooms.filter((r) => r.partnerId === p.id && r.isActive);
        const pSets = allSets.filter((s) => s.partnerId === p.id && s.isActive);
        const pStandalonePods = allPods.filter((pod) => pod.partnerId === p.id && (!pod.podSetId || pod.isStandalone) && pod.status !== 'inactive');
        const roomRates = pRooms.map((r) => Number(r.dailyRate)).filter((n) => !isNaN(n));
        const podRates = [
          ...pSets.map((s) => Number(s.hourlyRate)),
          ...pStandalonePods.map((pod) => Number(pod.hourlyRate)),
        ].filter((n) => !isNaN(n));
        // cheapest hourly rate per pod type (single / double / king), so a search card can show them
        const setRate = new Map(pSets.map((s) => [s.id, Number(s.hourlyRate)] as const));
        const byType: Record<string, number> = {};
        for (const pod of allPods) {
          if (pod.partnerId !== p.id || pod.status === 'inactive') continue;
          const r = Number(pod.hourlyRate) > 0 ? Number(pod.hourlyRate) : pod.podSetId ? setRate.get(pod.podSetId) : NaN;
          if (r == null || isNaN(r)) continue;
          byType[pod.podType] = byType[pod.podType] == null ? r : Math.min(byType[pod.podType], r);
        }
        const podTypeRates = (['single', 'double', 'king'] as const).filter((k) => byType[k] != null).map((k) => ({ type: k, from: byType[k] }));
        return {
          ...shapeHotel(p),
          summary: {
            podTypeRates,
            roomCount: pRooms.length,
            podSetCount: pSets.length,
            standalonePodCount: pStandalonePods.length,
            podCount: pSets.length * 2 + pStandalonePods.length,
            minRoomRate: roomRates.length ? Math.min(...roomRates) : null,
            minPodHourlyRate: podRates.length ? Math.min(...podRates) : null,
            hasPods: pSets.length > 0 || pStandalonePods.length > 0,
            hasRooms: pRooms.length > 0,
          },
        };
      });

      return { success: true, count: data.length, hotels: data };
    },
    { query: t.Object({ city: t.Optional(t.String()), type: t.Optional(t.String()) }) }
  )

  // ─── My hotel (partner portal) — resolves via gateway-injected x-user-id
  .get('/hotels/me', async ({ headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) {
      set.status = 401;
      return { success: false, message: 'Authentication required' };
    }
    const [p] = await db.select().from(partners).where(eq(partners.userId, userId));
    if (!p) {
      set.status = 404;
      return { success: false, message: 'No partner profile for this user' };
    }
    const pRooms = await db.select().from(rooms).where(eq(rooms.partnerId, p.id));
    const pSets = await db.select().from(podSets).where(eq(podSets.partnerId, p.id));
    const setIds = pSets.map((s) => s.id);
    const pPods = await db.select().from(pods).where(or(eq(pods.partnerId, p.id), setIds.length ? inArray(pods.podSetId, setIds) : eq(pods.partnerId, p.id)));
    return {
      success: true,
      hotel: {
        ...shapeHotel(p),
        rooms: pRooms.map(shapeRoom),
        podSets: pSets.map((s) => shapePodSet(s, pPods)),
        standalonePods: pPods.filter((pod) => !pod.podSetId || pod.isStandalone).map(shapeStandalonePod),
      },
    };
  })


  // ─── Hall layout ────────────────────────────────────────────
  .get('/hotels/:id/hall', async ({ params }) => ({ success: true, ...(await loadHalls(params.id)) }))

  .get('/hotels/me/hall', async ({ headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const [p] = await db.select().from(partners).where(eq(partners.userId, userId));
    if (!p) { set.status = 404; return { success: false, message: 'No partner profile for this user' }; }
    return { success: true, ...(await loadHalls(p.id)) };
  })

  .put(
    '/hotels/me/numbering',
    async ({ headers, body, set }) => {
      const userId = headers['x-user-id'] as string | undefined;
      if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
      const [p] = await db.select().from(partners).where(eq(partners.userId, userId));
      if (!p) { set.status = 404; return { success: false, message: 'No partner profile for this user' }; }
      const allow13 = (body as any)?.allow13 === true;
      await db.execute(sql`UPDATE partners SET allow_number_13 = ${allow13} WHERE id = ${p.id}`);
      return { success: true, numbering: { allow13 } };
    },
    { body: t.Any() }
  )

  .put(
    '/hotels/me/pod-sizes',
    async ({ headers, body, set }) => {
      const userId = headers['x-user-id'] as string | undefined;
      if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
      const [p] = await db.select().from(partners).where(eq(partners.userId, userId));
      if (!p) { set.status = 404; return { success: false, message: 'No partner profile for this user' }; }
      const b: any = body;
      const out: Record<string, { lengthMm: number; widthMm: number }> = {};
      for (const k of ['single', 'double', 'king'] as const) {
        const L = Math.round(Number(b?.[k]?.lengthMm)), W = Math.round(Number(b?.[k]?.widthMm));
        if (!(L >= 500 && L <= 4000 && W >= 500 && W <= 4000)) {
          set.status = 400;
          return { success: false, message: `The ${k} pod length and width must be between 500 mm and 4000 mm` };
        }
        out[k] = { lengthMm: L, widthMm: W };
      }
      await db.execute(sql`UPDATE partners SET pod_sizes = ${JSON.stringify(out)}::jsonb WHERE id = ${p.id}`);
      return { success: true, podSizes: out };
    },
    { body: t.Any() }
  )

  .put(
    '/hotels/me/hall',
    async ({ headers, body, set }) => {
      const userId = headers['x-user-id'] as string | undefined;
      if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
      const [p] = await db.select().from(partners).where(eq(partners.userId, userId));
      if (!p) { set.status = 404; return { success: false, message: 'No partner profile for this user' }; }
      const b: any = body;
      const widthMm = clampInt(b.widthMm, 2000, 200000, 0);
      const depthMm = clampInt(b.depthMm, 2000, 200000, 0);
      if (!widthMm || !depthMm) { set.status = 400; return { success: false, message: 'Hall width and depth must be between 2 m and 200 m' }; }
      const ceilingMm = clampInt(b.ceilingMm, 2200, 12000, 3000);
      const entrySide = HALL_SIDES.includes(b.entrySide) ? b.entrySide : 'bottom';
      const floorNo = clampInt(b.floor, 0, 50, 1);
      const raw: any[] = Array.isArray(b.objects) ? b.objects : [];
      if (raw.length > 500) { set.status = 400; return { success: false, message: 'Too many objects in the layout' }; }

      // pod sets / pods referenced by the layout must belong to this property
      const mySets = await db.select({ id: podSets.id }).from(podSets).where(eq(podSets.partnerId, p.id));
      const setIds = new Set(mySets.map((x) => x.id));
      const myPods = await db.select({ id: pods.id }).from(pods).where(or(eq(pods.partnerId, p.id), setIds.size ? inArray(pods.podSetId, [...setIds]) : eq(pods.partnerId, p.id)));
      const podIds = new Set(myPods.map((x) => x.id));

      const objects: any[] = [];
      for (const o of raw) {
        if (!HALL_KINDS.includes(o?.kind)) continue;
        const wMm = clampInt(o.wMm, 100, widthMm, 0);
        const dMm = clampInt(o.dMm, 100, depthMm, 0);
        if (!wMm || !dMm) continue;
        const refId = typeof o.refId === 'string' ? o.refId : null;
        if (o.kind === 'podset' && (!refId || !setIds.has(refId))) continue;
        if (o.kind === 'pod' && (!refId || !podIds.has(refId))) continue;
        objects.push({
          id: String(o.id || crypto.randomUUID()).slice(0, 60),
          kind: o.kind,
          refId,
          x: clampInt(o.x, 0, widthMm, 0),
          y: clampInt(o.y, 0, depthMm, 0),
          rotation: [0, 90, 180, 270].includes(Number(o.rotation)) ? Number(o.rotation) : 0,
          wMm,
          dMm,
          hMm: clampInt(o.hMm, 100, 12000, 2400),
          floor: o.kind === 'pod' ? undefined : clampInt(o.floor, 0, 50, floorNo),
          door: ['up', 'down', 'left', 'right'].includes(o.door) ? o.door : null,
          label: typeof o.label === 'string' ? o.label.slice(0, 40) : null,
        });
      }
      // Door clearance: a save may not create a pod with less than 2.5 ft in front of its door.
      // Pods that were already too tight in the saved plan (older layouts) are tolerated until the owner moves them.
      {
        const prev: any = await db.execute(sql`SELECT * FROM hall_layouts WHERE partner_id = ${p.id} ORDER BY floor`);
        const prevRows: any[] = prev.rows ?? prev;
        const base = prevRows.find((x) => (x.floor ?? 1) === floorNo) ?? prevRows.find((x) => (x.floor ?? 1) === 1) ?? prevRows[0];
        const already = new Set<string>();
        if (base) for (const b of doorClearanceProblems(parseJson<any[]>(base.objects, []), base.width_mm, base.depth_mm)) for (const id of b.refIds) already.add(id);
        const fresh = doorClearanceProblems(objects, widthMm, depthMm).filter((b) => b.refIds.some((id) => !already.has(id)));
        if (fresh.length) {
          set.status = 400;
          const names = [...new Set(fresh.flatMap((b) => b.names))].slice(0, 12);
          return {
            success: false,
            code: 'DOOR_CLEARANCE',
            message: `Less than 2.5 ft free in front of the door for ${names.join(', ')}${fresh.length > names.length ? ' and more' : ''}. Guests need room to climb down the ladder and walk out. Move those pods apart.`,
            pods: fresh.map((b) => ({ names: b.names, freeMm: Math.round(b.mm) })),
          };
        }
      }
      await db.execute(sql`
        INSERT INTO hall_layouts (partner_id, floor, width_mm, depth_mm, ceiling_mm, entry_side, objects, updated_at)
        VALUES (${p.id}, ${floorNo}, ${widthMm}, ${depthMm}, ${ceilingMm}, ${entrySide}, ${JSON.stringify(objects)}::jsonb, now())
        ON CONFLICT (partner_id, floor) DO UPDATE SET width_mm = EXCLUDED.width_mm, depth_mm = EXCLUDED.depth_mm,
          ceiling_mm = EXCLUDED.ceiling_mm, entry_side = EXCLUDED.entry_side, objects = EXCLUDED.objects, updated_at = now()
      `);
      return { success: true, ...(await loadHalls(p.id)) };
    },
    { body: t.Object({ floor: t.Optional(t.Number()), widthMm: t.Number(), depthMm: t.Number(), ceilingMm: t.Optional(t.Number()), entrySide: t.Optional(t.String()), objects: t.Optional(t.Array(t.Any())) }) }
  )


  // ─── Seat-map: whole hall with date-wise status for every pod ───────────
  // status: available | booked (confirmed / checked in) | held (pending payment) | blocked (maintenance / switched off)
  .get(
    '/hotels/:id/layout',
    async ({ params, query, set }) => {
      const [p] = await db.select().from(partners).where(eq(partners.id, params.id));
      if (!p) { set.status = 404; return { success: false, message: 'Hotel not found' }; }
      const from = query.checkIn ? new Date(query.checkIn) : new Date();
      const to = query.checkOut ? new Date(query.checkOut) : new Date(from.getTime() + 2 * 3600 * 1000);
      if (isNaN(from.getTime()) || isNaN(to.getTime()) || to <= from) {
        set.status = 400;
        return { success: false, message: 'Check-out must be after check-in' };
      }
      const pSets = await db.select().from(podSets).where(eq(podSets.partnerId, p.id));
      const setById = new Map(pSets.map((s) => [s.id, s]));
      const ids = pSets.map((s) => s.id);
      const pPods = await db.select().from(pods).where(or(eq(pods.partnerId, p.id), ids.length ? inArray(pods.podSetId, ids) : eq(pods.partnerId, p.id)));
      const podIds = pPods.map((x) => x.id);
      const busy: any = podIds.length
        ? await db.execute(sql`
            SELECT pod_id, status, created_at, group_id FROM bookings
             WHERE pod_id IN (${sql.join(podIds.map((id) => sql`${id}`), sql`, `)})
               AND status IN ('pending', 'confirmed', 'checked_in')
               AND check_in < ${to.toISOString()}::timestamp AND check_out > ${from.toISOString()}::timestamp`)
        : { rows: [] };
      const busyRows: any[] = busy.rows ?? busy;
      const statusOf = new Map<string, { status: string; holdUntil?: string }>();
      for (const b of busyRows) {
        const prev = statusOf.get(b.pod_id);
        if (b.status === 'pending') {
          if (!prev) statusOf.set(b.pod_id, { status: 'held', holdUntil: new Date(new Date(b.created_at).getTime() + 30 * 60 * 1000).toISOString() });
        } else {
          statusOf.set(b.pod_id, { status: 'booked' });
        }
      }
      const out = pPods
        .filter((x) => x.status !== 'inactive' || x.tag)
        .map((x) => {
          const set = x.podSetId ? setById.get(x.podSetId) : undefined;
          const row = x.rowLabel || set?.section || 'A';
          const deck = x.deck || (x.position === 'upper' ? 'upper' : 'lower');
          const col = x.colNo ?? null;
          const blocked = x.status === 'maintenance' || x.status === 'inactive';
          const st = blocked ? { status: 'blocked' } : statusOf.get(x.id) ?? { status: 'available' };
          return {
            id: x.id,
            podSetId: x.podSetId,
            row,
            col,
            deck,
            // a pod with no seat number on the plan is named by its own number, so two sets never share one label
            label: col == null ? x.podNumber : `${row}${col}${x.isStandalone ? '' : deck === 'upper' ? '-U' : '-L'}`,
            podNumber: x.podNumber,
            podType: x.podType,
            tag: x.tag,
            occupancy: x.maxOccupancy,
            dimensions: x.dimensions,
            hourlyRate: num(x.hourlyRate) ?? num(set?.hourlyRate) ?? 0,
            floor: set?.floor ?? 1,
            amenities: [x.hasAC && 'AC', x.hasTV && 'TV', x.hasCharger && 'Charger', x.hasLight && 'Light', x.hasVentilation && 'Ventilation'].filter(Boolean),
            ...st,
          };
        })
        .sort((a, b) => a.floor - b.floor || String(a.row).localeCompare(String(b.row)) || (a.col ?? 0) - (b.col ?? 0) || (a.deck === 'upper' ? 0 : 1) - (b.deck === 'upper' ? 0 : 1));
      const rowsMap = new Map<string, number>();
      for (const o of out) rowsMap.set(`${o.floor}:${o.row}`, Math.max(rowsMap.get(`${o.floor}:${o.row}`) ?? 0, o.col ?? 0));
      return {
        success: true,
        hotelId: p.id,
        window: { checkIn: from.toISOString(), checkOut: to.toISOString() },
        ...(await loadHalls(p.id)),
        counts: {
          total: out.length,
          available: out.filter((o) => o.status === 'available').length,
          booked: out.filter((o) => o.status === 'booked').length,
          held: out.filter((o) => o.status === 'held').length,
          blocked: out.filter((o) => o.status === 'blocked').length,
        },
        rows: [...rowsMap.entries()].map(([k, cols]) => ({ floor: Number(k.split(':')[0]), row: k.split(':')[1], cols })),
        pods: out,
      };
    },
    { query: t.Object({ checkIn: t.Optional(t.String()), checkOut: t.Optional(t.String()) }) }
  )

  // ─── Quick-generate: "Row A, 10 pods, upper + lower" ─────────
  .post(
    '/hotels/me/layout/generate',
    async ({ headers, body, set }) => {
      const userId = headers['x-user-id'] as string | undefined;
      if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
      const [p] = await db.select().from(partners).where(eq(partners.userId, userId));
      if (!p) { set.status = 404; return { success: false, message: 'No partner profile for this user' }; }
      const b: any = body;
      const rowLabel = String(b.row || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      const count = clampInt(b.count, 1, 60, 0);
      if (!rowLabel || !count) { set.status = 400; return { success: false, message: 'Give a row name (like A) and a pod count between 1 and 60' }; }
      const decks: 'both' | 'lower' | 'upper' = ['both', 'lower', 'upper'].includes(b.decks) ? b.decks : 'both';
      const podType = ['single', 'double', 'king'].includes(b.podType) ? b.podType : 'single';
      const floor = clampInt(b.floor, 0, 50, 1);
      const rate = Math.min(100000, Math.max(1, Number(b.hourlyRate) || 150));
      const tag = typeof b.tag === 'string' && b.tag ? String(b.tag).slice(0, 30) : null;

      const existing: any = await db.execute(sql`
        SELECT COALESCE(MAX(p.col_no), 0) AS maxcol, COUNT(*) AS total
          FROM pods p WHERE p.partner_id = ${p.id}`);
      const er = (existing.rows ?? existing)[0];
      if (Number(er.total) + count * (decks === 'both' ? 2 : 1) > 600) {
        set.status = 400; return { success: false, message: 'A property can have at most 600 pods' };
      }
      const rowMax: any = await db.execute(sql`SELECT COALESCE(MAX(col_no), 0) AS m FROM pods WHERE partner_id = ${p.id} AND row_label = ${rowLabel}`);
      let col = Number((rowMax.rows ?? rowMax)[0].m);
      const allow13 = await loadAllow13(p.id);
      const created: string[] = [];
      for (let i = 0; i < count; i++) {
        col += 1;
        if (!allow13) while (String(col).includes('13')) col += 1; // A12 is followed by A14
        const setNumber = `${rowLabel}${col}`;
        const [ps] = await db.insert(podSets).values({ partnerId: p.id, floor, section: rowLabel, setNumber: `${p.id.slice(0, 4).toUpperCase()}-${setNumber}`, hourlyRate: String(rate), isActive: true } as any).returning();
        const positions = decks === 'both' ? ['upper', 'lower'] : [decks];
        for (const pos of positions) {
          await db.insert(pods).values({
            partnerId: p.id, podSetId: ps.id, podNumber: `${setNumber}-${pos === 'upper' ? 'U' : 'L'}`,
            position: pos, podType, maxOccupancy: occupancyForType(podType), hourlyRate: String(rate),
            status: 'available', rowLabel, colNo: col, deck: pos, tag,
          } as any);
        }
        created.push(setNumber);
      }
      return { success: true, created: created.length, first: created[0], last: created[created.length - 1] };
    },
    { body: t.Object({ row: t.String(), count: t.Number(), decks: t.Optional(t.String()), podType: t.Optional(t.String()), floor: t.Optional(t.Number()), hourlyRate: t.Optional(t.Number()), tag: t.Optional(t.String()) }) }
  )

  // ─── Block / unblock a pod (maintenance) and edit its seat-map name ─────
  .patch(
    '/hotels/me/pods/:podId/seat',
    async ({ headers, params, body, set }) => {
      const userId = headers['x-user-id'] as string | undefined;
      if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
      const [p] = await db.select().from(partners).where(eq(partners.userId, userId));
      if (!p) { set.status = 404; return { success: false, message: 'No partner profile for this user' }; }
      const [pod] = await db.select().from(pods).where(and(eq(pods.id, params.podId), eq(pods.partnerId, p.id)));
      if (!pod) { set.status = 404; return { success: false, message: 'Pod not found in your property' }; }
      const b: any = body;
      const update: Record<string, unknown> = { updatedAt: new Date() };
      if (b.blocked === true) update.status = 'maintenance';
      if (b.blocked === false && pod.status === 'maintenance') update.status = 'available';
      if (typeof b.rowLabel === 'string') update.rowLabel = b.rowLabel.trim().toUpperCase().slice(0, 4) || null;
      if (b.colNo !== undefined) update.colNo = clampInt(b.colNo, 1, 200, 1);
      if (['upper', 'lower'].includes(b.deck)) update.deck = b.deck;
      if (b.tag !== undefined) update.tag = b.tag ? String(b.tag).slice(0, 30) : null;
      const [updated] = await db.update(pods).set(update as any).where(eq(pods.id, pod.id)).returning();
      return { success: true, pod: { id: updated.id, status: updated.status, rowLabel: updated.rowLabel, colNo: updated.colNo, deck: updated.deck, tag: updated.tag } };
    },
    { body: t.Object({ blocked: t.Optional(t.Boolean()), rowLabel: t.Optional(t.String()), colNo: t.Optional(t.Number()), deck: t.Optional(t.String()), tag: t.Optional(t.String()) }) }
  )

  // ─── Update my property profile (what customers see) ────────
  .patch(
    '/hotels/me',
    async ({ headers, body, set }) => {
      const userId = headers['x-user-id'] as string | undefined;
      if (!userId) {
        set.status = 401;
        return { success: false, message: 'Authentication required' };
      }
      const [p] = await db.select().from(partners).where(eq(partners.userId, userId));
      if (!p) {
        set.status = 404;
        return { success: false, message: 'No partner profile for this user' };
      }
      const clean = (v?: string) => (v === undefined ? undefined : v.trim());
      const update: Record<string, unknown> = { updatedAt: new Date() };
      const fields = ['businessName', 'description', 'address', 'city', 'state', 'pincode', 'contactPerson', 'contactPhone', 'contactEmail'] as const;
      for (const f of fields) {
        const v = clean((body as any)[f]);
        if (v === undefined) continue;
        if (['businessName', 'address', 'city', 'state', 'pincode'].includes(f) && v === '') {
          set.status = 400;
          return { success: false, message: `${f} cannot be empty` };
        }
        update[f] = v === '' ? null : v;
      }
      if (update.contactEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(update.contactEmail))) {
        set.status = 400;
        return { success: false, message: 'Enter a valid contact email' };
      }
      if (update.pincode && !/^\d{6}$/.test(String(update.pincode))) {
        set.status = 400;
        return { success: false, message: 'Pincode must be 6 digits' };
      }
      const [updated] = await db.update(partners).set(update as any).where(eq(partners.id, p.id)).returning();
      return { success: true, hotel: shapeHotel(updated) };
    },
    {
      body: t.Object({
        businessName: t.Optional(t.String()),
        description: t.Optional(t.String()),
        address: t.Optional(t.String()),
        city: t.Optional(t.String()),
        state: t.Optional(t.String()),
        pincode: t.Optional(t.String()),
        contactPerson: t.Optional(t.String()),
        contactPhone: t.Optional(t.String()),
        contactEmail: t.Optional(t.String()),
      }),
    }
  )

  // ─── Hotel detail with full inventory ───────────────────────
  // Published guest reviews for a property (public)
  .get('/hotels/:id/reviews', async ({ params }) => {
    const r: any = await db.execute(sql`
      SELECT r.id, r.rating, r.title, r.body, r.partner_reply, r.created_at, u.first_name
      FROM reviews r LEFT JOIN users u ON u.id = r.user_id
      WHERE r.partner_id = ${params.id} AND r.status = 'published'
      ORDER BY r.created_at DESC LIMIT 30`);
    const rows = (r.rows ?? r).map((x: any) => ({
      id: x.id, rating: x.rating, title: x.title, body: x.body, reply: x.partner_reply, createdAt: x.created_at, guest: x.first_name || 'Guest',
    }));
    return { success: true, count: rows.length, reviews: rows };
  })

  .get('/hotels/:id', async ({ params, set }) => {
    const [p0] = await db.select().from(partners).where(eq(partners.id, params.id));
    const [p] = p0 ? await withRealReviews(db, [p0]) : [];
    if (!p) {
      set.status = 404;
      return { success: false, message: 'Hotel not found' };
    }
    const pRooms = await db.select().from(rooms).where(eq(rooms.partnerId, p.id));
    const pSets = await db.select().from(podSets).where(eq(podSets.partnerId, p.id));
    const setIds = pSets.map((s) => s.id);
    const pPods = await db.select().from(pods).where(or(eq(pods.partnerId, p.id), setIds.length ? inArray(pods.podSetId, setIds) : eq(pods.partnerId, p.id)));

    return {
      success: true,
      hotel: {
        ...shapeHotel(p),
        rooms: pRooms.map(shapeRoom),
        podSets: pSets.map((s) => shapePodSet(s, pPods)),
        standalonePods: pPods.filter((pod) => !pod.podSetId || pod.isStandalone).map(shapeStandalonePod),
      },
    };
  })

  // ─── Rooms for a hotel ──────────────────────────────────────
  .get('/hotels/:id/rooms', async ({ params }) => {
    const pRooms = await db.select().from(rooms).where(eq(rooms.partnerId, params.id));
    return { success: true, count: pRooms.length, rooms: pRooms.map(shapeRoom) };
  })

  // ─── Pod sets for a hotel ───────────────────────────────────
  .get('/hotels/:id/pods', async ({ params }) => {
    const pSets = await db.select().from(podSets).where(eq(podSets.partnerId, params.id));
    const setIds = pSets.map((s) => s.id);
    const pPods = await db.select().from(pods).where(or(eq(pods.partnerId, params.id), setIds.length ? inArray(pods.podSetId, setIds) : eq(pods.partnerId, params.id)));
    return {
      success: true,
      count: pSets.length,
      podSets: pSets.map((s) => shapePodSet(s, pPods)),
      standalonePods: pPods.filter((pod) => !pod.podSetId || pod.isStandalone).map(shapeStandalonePod),
    };
  })

  .get('/rooms/:id', async ({ params, set }) => {
    const [r] = await db.select().from(rooms).where(eq(rooms.id, params.id));
    if (!r) {
      set.status = 404;
      return { success: false, message: 'Room not found' };
    }
    return { success: true, room: shapeRoom(r) };
  })

  .get('/pod-sets/:id', async ({ params, set }) => {
    const [s] = await db.select().from(podSets).where(eq(podSets.id, params.id));
    if (!s) {
      set.status = 404;
      return { success: false, message: 'Pod set not found' };
    }
    const pPods = await db.select().from(pods).where(eq(pods.podSetId, s.id));
    return { success: true, podSet: shapePodSet(s, pPods) };
  })

  // ═══ PARTNER MANAGEMENT (used by partner portal/app) ═══════
  // NOTE: ownership (partnerId belongs to caller) is enforced at the
  // gateway/auth layer; these accept partnerId directly for now.

  // Create / add a room to a hotel
  .post(
    '/hotels/:id/rooms',
    async ({ params, body, headers, set }) => {
      if (!(await ownsPartner(headers as Record<string, unknown>, params.id))) { set.status = 403; return FORBIDDEN; }
      const [partner] = await db.select().from(partners).where(eq(partners.id, params.id));
      if (!partner) {
        set.status = 404;
        return { success: false, message: 'Hotel not found' };
      }
      const [created] = await db
        .insert(rooms)
        .values({
          partnerId: params.id,
          roomNumber: body.roomNumber,
          name: body.name,
          roomType: (body.roomType as any) ?? 'standard',
          floor: body.floor ?? 1,
          maxGuests: body.maxGuests ?? 2,
          bedType: (body.bedType as any) ?? 'double',
          numBeds: body.numBeds ?? 1,
          areaSqFt: body.areaSqFt,
          dailyRate: String(body.dailyRate),
          weeklyRate: body.weeklyRate != null ? String(body.weeklyRate) : null,
          extraGuestCharge: body.extraGuestCharge != null ? String(body.extraGuestCharge) : '500',
          amenities: (body.amenities ?? []) as any,
          images: (body.images ?? []) as any,
          description: body.description,
        })
        .returning();
      set.status = 201;
      return { success: true, room: shapeRoom(created) };
    },
    {
      body: t.Object({
        roomNumber: t.String(),
        name: t.Optional(t.String()),
        roomType: t.Optional(t.String()),
        floor: t.Optional(t.Number()),
        maxGuests: t.Optional(t.Number()),
        bedType: t.Optional(t.String()),
        numBeds: t.Optional(t.Number()),
        areaSqFt: t.Optional(t.Number()),
        dailyRate: t.Number(),
        weeklyRate: t.Optional(t.Number()),
        extraGuestCharge: t.Optional(t.Number()),
        amenities: t.Optional(t.Array(t.String())),
        images: t.Optional(t.Array(t.String())),
        description: t.Optional(t.String()),
      }),
    }
  )

  // Update a room (incl. pricing + status)
  .patch(
    '/rooms/:id',
    async ({ params, body, headers, set }) => {
      const [roomRow] = await db.select({ p: rooms.partnerId }).from(rooms).where(eq(rooms.id, params.id));
      if (!roomRow) { set.status = 404; return { success: false, message: 'Room not found' }; }
      if (!(await ownsPartner(headers as Record<string, unknown>, roomRow.p))) { set.status = 403; return FORBIDDEN; }
      const update: Record<string, unknown> = { updatedAt: new Date() };
      if (body.name !== undefined) update.name = body.name;
      if (body.roomType !== undefined) update.roomType = body.roomType;
      if (body.maxGuests !== undefined) update.maxGuests = body.maxGuests;
      if (body.bedType !== undefined) update.bedType = body.bedType;
      if (body.numBeds !== undefined) update.numBeds = body.numBeds;
      if (body.dailyRate !== undefined) update.dailyRate = String(body.dailyRate);
      if (body.weeklyRate !== undefined) update.weeklyRate = body.weeklyRate != null ? String(body.weeklyRate) : null;
      if (body.extraGuestCharge !== undefined) update.extraGuestCharge = String(body.extraGuestCharge);
      if (body.amenities !== undefined) update.amenities = body.amenities as any;
      if (body.images !== undefined) update.images = body.images as any;
      if (body.description !== undefined) update.description = body.description;
      if (body.status !== undefined) update.status = body.status;
      if (body.isActive !== undefined) update.isActive = body.isActive;

      const [updated] = await db.update(rooms).set(update).where(eq(rooms.id, params.id)).returning();
      if (!updated) {
        set.status = 404;
        return { success: false, message: 'Room not found' };
      }
      return { success: true, room: shapeRoom(updated) };
    },
    {
      body: t.Object({
        name: t.Optional(t.String()),
        roomType: t.Optional(t.String()),
        maxGuests: t.Optional(t.Number()),
        bedType: t.Optional(t.String()),
        numBeds: t.Optional(t.Number()),
        dailyRate: t.Optional(t.Number()),
        weeklyRate: t.Optional(t.Number()),
        extraGuestCharge: t.Optional(t.Number()),
        amenities: t.Optional(t.Array(t.String())),
        images: t.Optional(t.Array(t.String())),
        description: t.Optional(t.String()),
        status: t.Optional(t.String()),
        isActive: t.Optional(t.Boolean()),
      }),
    }
  )

  // Add a pod set (2 stacked pods) or a standalone single pod to a hotel
  .post(
    '/hotels/:id/pod-sets',
    async ({ params, body, headers, set }) => {
      if (!(await ownsPartner(headers as Record<string, unknown>, params.id))) { set.status = 403; return FORBIDDEN; }
      const [partner] = await db.select().from(partners).where(eq(partners.id, params.id));
      if (!partner) {
        set.status = 404;
        return { success: false, message: 'Hotel not found' };
      }
      const podType = (body.podType as any) ?? 'single';
      const maxOccupancy = occupancyForType(body.podType, body.maxOccupancy);
      if (body.mode === 'single') {
        const podNumber = body.podNumber || autoPodNumber(body.setNumber || 'POD', 'S');
        const [createdPod] = await db
          .insert(pods)
          .values({
            partnerId: params.id,
            podSetId: null,
            podNumber,
            displayName: body.podName,
            position: 'single',
            podType,
            maxOccupancy,
            dimensions: body.dimensions,
            hourlyRate: String(body.hourlyRate ?? 150),
            isStandalone: true,
          })
          .returning();
        set.status = 201;
        return { success: true, pod: shapeStandalonePod(createdPod) };
      }
      const [createdSet] = await db
        .insert(podSets)
        .values({
          partnerId: params.id,
          ownerId: body.ownerId,
          ownership: (body.ownership as any) ?? 'naploo',
          floor: body.floor ?? 1,
          section: body.section,
          setNumber: body.setNumber,
          hourlyRate: String(body.hourlyRate ?? 150),
        })
        .returning();

      // Auto-create the two stacked pods (upper + lower), with optional manual numbers/names.
      const created = await db
        .insert(pods)
        .values([
          {
            partnerId: params.id,
            podSetId: createdSet.id,
            podNumber: body.upperPodNumber || autoPodNumber(body.setNumber, 'U'),
            displayName: body.upperPodName,
            position: 'upper',
            podType,
            maxOccupancy,
            dimensions: body.dimensions,
            hourlyRate: body.upperHourlyRate != null ? String(body.upperHourlyRate) : null,
            isStandalone: false,
          },
          {
            partnerId: params.id,
            podSetId: createdSet.id,
            podNumber: body.lowerPodNumber || autoPodNumber(body.setNumber, 'L'),
            displayName: body.lowerPodName,
            position: 'lower',
            podType,
            maxOccupancy,
            dimensions: body.dimensions,
            hourlyRate: body.lowerHourlyRate != null ? String(body.lowerHourlyRate) : null,
            isStandalone: false,
          },
        ])
        .returning();

      set.status = 201;
      return { success: true, podSet: shapePodSet(createdSet, created) };
    },
    {
      body: t.Object({
        mode: t.Optional(t.Union([t.Literal('set'), t.Literal('single')])),
        setNumber: t.String(),
        podNumber: t.Optional(t.String()),
        podName: t.Optional(t.String()),
        upperPodNumber: t.Optional(t.String()),
        upperPodName: t.Optional(t.String()),
        lowerPodNumber: t.Optional(t.String()),
        lowerPodName: t.Optional(t.String()),
        podType: t.Optional(t.Union([t.Literal('single'), t.Literal('double'), t.Literal('king')])),
        maxOccupancy: t.Optional(t.Number()),
        dimensions: t.Optional(t.String()),
        hourlyRate: t.Optional(t.Number()),
        upperHourlyRate: t.Optional(t.Number()),
        lowerHourlyRate: t.Optional(t.Number()),
        ownership: t.Optional(t.String()),
        ownerId: t.Optional(t.String()),
        floor: t.Optional(t.Number()),
        section: t.Optional(t.String()),
      }),
    }
  )

  // Update a pod set (pricing / active)
  .patch(
    '/pod-sets/:id',
    async ({ params, body, headers, set }) => {
      const [setRow] = await db.select({ p: podSets.partnerId }).from(podSets).where(eq(podSets.id, params.id));
      if (!setRow) { set.status = 404; return { success: false, message: 'Pod set not found' }; }
      if (!(await ownsPartner(headers as Record<string, unknown>, setRow.p))) { set.status = 403; return FORBIDDEN; }
      const update: Record<string, unknown> = { updatedAt: new Date() };
      if (body.hourlyRate !== undefined) update.hourlyRate = String(body.hourlyRate);
      if (body.section !== undefined) update.section = body.section;
      if (body.floor !== undefined) update.floor = body.floor;
      if (body.isActive !== undefined) update.isActive = body.isActive;

      const [updated] = await db.update(podSets).set(update).where(eq(podSets.id, params.id)).returning();
      if (!updated) {
        set.status = 404;
        return { success: false, message: 'Pod set not found' };
      }
      const pPods = await db.select().from(pods).where(eq(pods.podSetId, updated.id));
      return { success: true, podSet: shapePodSet(updated, pPods) };
    },
    {
      body: t.Object({
        hourlyRate: t.Optional(t.Number()),
        section: t.Optional(t.String()),
        floor: t.Optional(t.Number()),
        isActive: t.Optional(t.Boolean()),
      }),
    }
  )

  .listen({
    hostname: process.env.HOTEL_SERVICE_HOST || '127.0.0.1',
    port: Number(process.env.HOTEL_SERVICE_PORT || 3007),
  });

console.log(`🏨 Naploo Hotel Service running at http://localhost:${app.server?.port}`);

export type App = typeof app;
