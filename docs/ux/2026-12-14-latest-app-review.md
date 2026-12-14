# Latest customer and partner app review

Reviewed main commit `eba561e` (14 December 2026), including Claude's customer density audit merge, native photo viewer and partner API/login updates. Earlier uncommitted audit work was kept separate; this review does not replay or overwrite it.

## Remaining findings

1. **High: occupied rooms can be marked available without checking out their booking.** `apps/partner/app/room/[id].tsx:40` offers Set Available for every status except available. `apps/partner/src/store/partner.ts:192` sends that state directly to PATCH /rooms/:id, whose handler accepts it without a booking transition. This can leave a checked-in booking and available room inconsistent. Restrict the maintenance toggle to available/maintenance states and direct occupied rooms through checkout. Verified by tracing UI, store and endpoint; no live room state was changed.
2. **Medium: Edit Room is still a placeholder.** `apps/partner/app/room/[id].tsx:116` shows an "Edit functionality coming soon" alert. It cannot change room details. Implement the form or remove the advertised action until available.
3. **Medium: password login does not validate partner role.** `apps/partner/app/(auth)/login.tsx:56` persists any successful general login and navigates to the dashboard, unlike the role check in OTP login at line 88. A valid customer email/password can enter the partner shell and encounter denied PMS requests. Apply the same partner-role validation before saving the session. This is a client UX/session routing issue, not evidence that backend ownership checks are bypassed.

## Corrected date regression

The timestamp normalizer treated the final `-12` in `2026-12-12` as a timezone offset. Existing regression tests reproduced the issue: formatDate returned an em dash. The patch limits short-offset normalization to values containing a time portion. The complete existing date regression script passes with the patch.

## Verification and limits

- Latest customer and partner TypeScript checks passed on the server in `/home/awsclint/Naploo`.
- Date regression script initially failed on main, then passed against the patched utility in isolated server directory `/home/awsclint/naploo-latest-review`, with `TZ=UTC bun scripts/test-mobile-dates.ts`.
- Public customer and partner APK download URLs returned HTTP 200 and APK content types.
- Source review covered new photo gestures, app/session routing, room/pod status actions and download wiring.
- Installed customer builds on the connected phones predated the newest customer APK. Screens from those builds are not evidence that all latest photo gestures or signed-in flows pass.
- No SMS/OTP was sent, payment made, booking cancelled or live inventory changed. Full latest-binary authenticated acceptance testing remains outstanding.
- This review's date fix is a source patch; it does not rebuild or replace the published APKs.
