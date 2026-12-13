# Hall layout: floors, vertical/horizontal pods, real 3D (handoff)

Date: 2026-12-13. Branch: `claude/naploo-pms-folder-match-313c0d`. Status: committed, **not pushed, not deployed, migration not run**.

## What the owner and the guest get

- **Owner (partner portal, Hall layout):** every floor has its own plan (size, entrance, pods, stairs and other fixtures). The owner places pods on a 2D canvas, turns them vertical or horizontal, flips the door, and checks a live 3D preview before saving.
- **Guest (web):** the seat map has three views: 2D plan (real positions), 3D hall (real BIDUA pod models), and the old list. Floors and upper/lower bunks work in all of them.
- **Guest (app):** the same 2D plan and 3D hall, shown through a web view of the website page `/embed/hall`, so app and website always match. The old list view is still there.

## Rules built in

1. **Vertical / horizontal.** Vertical pod = long side runs up and down, door on the short end (rotation 0 or 180). Horizontal pod = long side runs left to right, door on the long side (rotation 90 or 270). Rotation 0 and 90 face the bottom of the plan, 180 and 270 face the top. This is the BIDUA convention.
2. **Space in front of every door: at least 2.5 ft (762 mm).** Comfortable is 3 ft (914 mm). Measured from the pod footprint (which already includes the ladder) to the next pod, fixture or wall. Pods standing back to back are not affected.
   - Canvas: red pods, red strip in front of the door, Save is disabled.
   - Server: `PUT /hotels/me/hall` answers 400 with code `DOOR_CLEARANCE`. Pods that were already too tight in the saved plan are tolerated until the owner moves them; only new violations are rejected.
   - Change the limit in two places if needed: `MIN_DOOR_CLEAR_MM` in `apps/web/src/lib/hallCatalog.ts` and in `services/hotel-service/src/index.ts`.
3. **Pods in a line with no gap.** Auto-arrange has "Gap between pods in a row (mm)" (default 0). Dragged pods click onto the edge of neighbours within 18 cm (can be switched off). "Close gaps in row" and "Close gaps in column" slide a whole line together and line the doors up on the same edge.

## Which 3D models

Copied from BIDUA Pods (`public/models`): `flagship-vertical.glb`, `flagship-horizontal.glb` for pods; stairs, lift, reception desk, bathroom, locker, sofa, table, door, gate, chair, round table for fixtures. Draco-compressed. The Draco decoder is served from our own `/draco/`, not a third-party CDN. Sketchfab models are CC-BY 4.0: credits are in `apps/web/public/models/ATTRIBUTION.json` and a credit line shows under the 3D view.

Rendering: `three@0.184.0`, `@react-three/fiber@8.18.0`, `@react-three/drei@9.122.0` (React 18 compatible, no known advisories at these versions; `three` advisories only affect versions below 0.137). `@types/three@0.184.0` as dev dependency.

A single-capsule (mono-layer) pod uses the same model squashed to about half height, because BIDUA has no single-level model.

## Files

Web (`apps/web`)
- `src/lib/hallCatalog.ts` (new): pod sizes, models, fixtures, rotation helpers, door-clearance constants, status colours.
- `src/lib/hallScene.ts` (new): builds one floor's scene from seats + saved layout. 2D, 3D and the owner preview all use it.
- `src/components/pods/Hall3DScene.tsx` (new): the 3D scene (models, clickable upper/lower bunk layers, walls, entrance, camera presets).
- `src/components/pods/Hall3D.tsx`, `Hall3D.module.css` (replaced): wrapper with Angled / Top / Front / Names buttons.
- `src/components/pods/Hall2D.tsx` (new): guest 2D plan drawn to scale.
- `src/components/pods/HallSeatMap.tsx`: views 2D plan / 3D / List, per-floor hall, optional locked view for the app.
- `src/app/partner/portal/hall-layout/page.tsx`: floor tabs, Add floor, Copy from floor, per-floor size.
- `src/app/partner/portal/hall-layout/HallCanvas.tsx`: 2D/3D toggle, vertical/horizontal/flip/turn, auto-arrange (4 ways), door clearance, no-gap tools.
- `src/app/embed/hall/page.tsx` (new) and `src/components/layout/LayoutWrapper.tsx`: chrome-free page for the app.
- `public/models`, `public/hall-assets`, `public/draco` (new assets).

App (`apps/mobile`)
- `src/components/HallSeatMap.tsx`: 2D plan / 3D hall / List switch. Uses env `EXPO_PUBLIC_WEB_URL` (default `https://naploo.com`).

Backend and database
- `services/hotel-service/src/index.ts`: per-floor halls (`loadHalls`), `floor` on PUT, new `halls` map in the layout, `lift` kind, door-clearance check.
- `packages/db/migrations/20261214-hall-floors.sql` (new): adds `floor` to `hall_layouts`, primary key becomes `(partner_id, floor)`. Existing rows become floor 1. Safe to run twice.

## API changes (all backward compatible)

- `GET /hotels/:id/layout`, `GET /hotels/:id/hall`, `GET /hotels/me/hall` now also return `halls`: `{ "1": {...}, "2": {...} }` by floor. `hall` still returns floor 1, so older apps keep working.
- `PUT /hotels/me/hall` accepts `floor` (default 1). Amenity objects carry a `floor`; objects without one count for every floor (older saves).
- Older properties: a floor with no saved plan uses the earlier shared plan. When an owner saves one floor, the other floors are copied from the shared plan first, so no pod position is lost.

## Deploy order

1. Run `20261214-hall-floors.sql`.
2. Deploy hotel-service (it uses `ON CONFLICT (partner_id, floor)`, so it fails before step 1).
3. Deploy web (the app's 2D/3D needs `/embed/hall`).
4. Release the app.

## What was tested, and what was not

Tested in a browser on mock data: guest 3D (models, stairs, reception, entrance, status colours, tap to pick), guest 2D plan, owner canvas (vertical and horizontal auto-arrange, door clearance colours and blocked Save, 3D preview of unsaved changes, close gaps in row), the `/embed/hall` page loads. The door-clearance helper was run on sample layouts (600 and 761 mm flagged, 762 and 914 mm pass, wall cases).

Not tested: the app web view on a device or simulator, the migration on a real database, the running hotel-service endpoints, a real property with several floors and bookings.

## Known limits

- `tsc` shows 5 `TS2786` errors in `Hall3DScene.tsx` caused by two copies of `@types/react` in the monorepo (the repo already has 300+ such errors). No runtime effect.
- The door-clearance rule applies to door-up and door-down only, which is all the owner can choose.
- Pod group (upper/lower bunk) shares one footprint; the 3D model shows the whole stack.
