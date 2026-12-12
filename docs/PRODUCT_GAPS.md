# Naploo: product gaps and roadmap

Date: 2026-12-12. Sources: a static read of this repo, and live end-to-end tests on naploo.com
(vendor approval, listing, walk-in, customer booking, check-in, payment, checkout, invoice).
Severity: **P0** security or money, **P1** core flow broken or missing, **P2** parity with
mature booking and PMS products, **P3** polish.

Items marked (verified) were reproduced or confirmed in code by hand. Others come from the
static audit and should be re-checked before fixing.

## How the pieces link today

| Surface | Reads and writes | State |
|---|---|---|
| Customer web | gateway: search, quote, bookings, payments | Real |
| Customer mobile | same gateway, plus local fallbacks | Partly fake (see L2, L3) |
| Partner web portal | gateway `/hotels/me`, `/pms/*` | Real, now covers the full desk flow |
| Partner mobile app | local store with generated data | **Not connected** (L1) |
| Admin panel | gateway `/admin/*` | Real for users, partners, bookings, payments, payouts |
| Investor app | `/investors/*` | Real, no token refresh |

One `bookings` table feeds web, mobile, partner portal and admin. The partner mobile app is the
only surface that does not see it.

## P0: security and money

| ID | Gap | Where | Fix |
|---|---|---|---|
| S1 (fixed 2026-12-12) | Cashfree webhook has no signature check; anyone can post a PAID status and confirm a booking (verified) | `services/payment-service/src/index.ts` `/payments/cashfree/webhook` | Verify the signature header and re-fetch the order from Cashfree before confirming |
| S2 (fixed 2026-12-12) | Booking confirm, check-in and check-out in booking-service have no role or ownership check (verified). Any user can confirm a booking without paying or cancel someone else's | `services/booking-service/src/index.ts` (`/bookings/:id/*`) | Owner or partner-of-property only; confirm only from the payment service |
| S3 (fixed 2026-12-12) | Any logged-in user can refund payments and list payments | gateway treats `/payments/*` as "authed" | Role and ownership checks on refund and list |
| S4 (fixed 2026-12-12) | Hotel-service and PMS folio endpoints do not check that the caller owns the hotel: room and pod edits, folio charges, payments and checkout, invoice PDF. (Check-in and check-out in pms-service were fixed on 2026-12-12.) | `services/hotel-service`, `services/pms-service` | Shared `assertPartnerOwns(resource)` helper |
| S5 (partly fixed 2026-12-12: CSPRNG, 5-attempt lockout, no OTP logging in production; still in development mode until MSG91 keys exist) | Auth-service runs in development mode, so `/send-otp` returns the OTP on screen, OTPs use `Math.random`, no per-code attempt limit (verified: OTP shows on the login page) | `ecosystem.config.cjs`, `services/auth-service` | `NODE_ENV=production`, real SMS (MSG91 key), `crypto` random, attempt lockout |
| S6 (fixed 2026-12-13: mock Razorpay only with ALLOW_MOCK_PAYMENTS=1) | Mock-mode Razorpay verification accepts any signature when keys are absent | `payment-service` `/payments/verify` | Fail closed outside development |
| S7 (fixed 2026-12-12) | `.env.bak.20260606_212417` is tracked in git with a test key and DB URL (verified). JWT secrets fall back to published defaults | repo root, `auth-service`, `api-gateway` | Rotate, remove from history, refuse to boot without secrets |
| S8 (fixed 2026-12-13: ADMIN_API_KEY required, header only, constant-time compare; key stored on the server in /home/awsclint/admin-api-key.txt) | Partner applications API falls back to a hardcoded admin key | `apps/web/src/app/api/partner-applications/route.ts` | Require `ADMIN_API_KEY` |
| S9 (fixed 2026-12-13: one credit per booking, unique index) | Investor earnings can be credited twice (verify plus two webhooks, no idempotency) | `payment-service` `notifyInvestorIfPodOwner` | Idempotency key per payment |
| S10 (fixed 2026-12-13: server prices coupons from the coupons table plus WELCOME10 and NAPLOO50; client amounts ignored) | `couponDiscount` is trusted from the client; amount paid is never compared with the booking total | booking and payment services | Look up the coupon server-side, compare amounts |
| S11 (fixed 2026-12-13 on the gateway and auth: naploo.com and subdomains only, CORS_ORIGINS to extend; internal services are localhost-only) | CORS is `origin: true` with credentials on every service | all services | Allow-list the real origins |
| S12 (done 2026-12-13: refresh tokens are single use, reuse after 2 minutes ends all of that user's sessions; 5 wrong passwords lock an email out of /login for 15 minutes; web and mobile clients store the new token and share one refresh. Mobile apps need a new EAS build to get the single-flight change) | Refresh tokens are not rotated; admin session expired mid-test (verified) | `auth-service`, `apps/web/src/app/admin/page.tsx` | Rotate on use, silent refresh for admin |

## P1: core flow

| ID | Gap | Notes |
|---|---|---|
| F1 (wired 2026-12-12; delivery waits for MSG91 and Resend keys) | **No notifications were sent** for booking confirmed, cancelled or checked-in. The notify service exists but nothing calls it, and without keys it reports `sent: true` while only logging | Wire booking events to SMS and email; report mock mode honestly |
| F2 (done 2026-12-12: code shown to guest, checked at desk; no lock hardware or SMS delivery yet) | **Unlock OTP did not exist**, but the confirmation page promises one 30 minutes before the slot | Generate per booking, deliver by SMS, validate at the lock or desk |
| F3 (done 2026-12-12: 60 second job in booking-service) | Unpaid `pending` bookings hold inventory forever; no expiry job, no no-show job | Scheduler: expire pending after N minutes, mark no-shows |
| F4 (done 2026-12-13: exclusion constraints bookings_no_overlap_pod and _room, created by booking-service at startup; needs btree_gist, which the app user could create; clash returns 409) | Double booking is checked in app code only (select then insert); two simultaneous requests can both win | Postgres exclusion constraint on (unit, time range) |
| F5 (done 2026-12-12 for the web; mobile app still shows its own numbers) | Search results ignored dates and bookings; the card says "2 pods available" even when one is taken (verified) | Availability-aware search; real pod counts |
| F6 (done 2026-12-12: guests rate after check-out, shown on the property page, rating feeds the search card; partner reply and admin moderation already existed) | Customers cannot submit reviews; several tables (`reviews`, `coupons`, `hotel_images`, `promotions`, `cms_pages`, `notifications_log`) are used in raw SQL but are not in the schema or migrations | Review form after checkout; add tables to migrations |
| F7 (partly done 2026-12-13: failed cancel refunds go to refund_queue and are retried with backoff, 8 tries then logged for manual action; Cashfree refund webhook re-checks with Cashfree and re-queues FAILED refunds; GET /payments/refund-queue for admin; guest told when delayed. Still open: per-hotel cancellation policy, admin UI for the queue, real Cashfree sandbox test) | Refund failures after cancel are not retried; Cashfree refund webhooks not handled; no per-hotel cancellation policy | Refund queue, webhook, policy field |
| F8 (done 2026-12-12: GET /bookings/:id/invoice, printable HTML with property GSTIN, only for confirmed/checked-in/checked-out, owner/partner/admin; no sequential GST invoice series yet, number is INV-<booking no>; partner PMS invoice template is a separate older one) | Customers cannot download an invoice or receipt (print only); partners only get printable HTML | PDF invoice with GSTIN for both sides |
| F9 (done 2026-12-13: ID type + last 4 + name on ID required before check-in, desk and walk-in; pending bookings with an unfinished online payment are blocked (pay-at-property pending bookings may check in); full number and photo deliberately not stored; no Form C for foreign guests yet) | No guest ID or KYC capture at check-in; a `pending` booking can be checked in | ID capture step, require confirmed or paid-at-desk |
| F10 (partly done 2026-12-13: owner adds bank account in Earnings, number encrypted with BANK_ENC_KEY and shown masked, any change resets verification; settlements list for the partner; admin Bank button shows full details and marks verified; a partner payout cannot be processed until verified. Still open: automated transfer through a payout provider, penny-drop verification, PAN/TDS capture) | Partner payout: no bank details capture, settlement is generated and marked paid by hand | Bank details with verification, payout statements, then automated transfer |
| F11 (done 2026-12-12: upload to server disk at /home/awsclint/Naploo-uploads, served at /uploads; move to S3 or a CDN bucket before scaling beyond one server; no room-level or pod-level photos yet) | No photo upload for hotels, rooms or pods; the gallery takes a typed URL | Object storage (S3), upload endpoint, image resizing |
| F12 (partly done 2026-12-13: partner owners and staff reset by a phone code at /partner/portal/reset-password (10 min, 5 tries, 3 per hour, signs out everywhere); signed-in users set or change a password in Settings; admin accounts are NOT resettable by OTP on purpose. Still open: email delivery of reset links, admin password reset by another admin, staff invite that sets a credential. Reset code is echoed in the response while auth-service is in dev mode, same as login OTP, so S5 must be closed first) | No password set or reset flow for partner and admin accounts; staff invites set no credential | Set-password link, reset, optional OTP login for staff |
| F14 (not a gap: web cancel already existed; added a refund preview dialog 2026-12-12) | Cancel on web used a plain confirm box with no refund info | Done |
| F13 (done 2026-12-13: /contact and /apply save to support_tickets via public POST /support/enquiry with validation and rate limit; /tickets is the signed-in user's real tickets; email to the team only when SUPPORT_EMAIL is set and the notification provider has keys, otherwise tickets are read in the admin Tickets screen) | `/apply` partner application, `/contact` and `/tickets` pages are simulated and save nothing | Persist and notify the team |

## P1: linking between apps

| ID | Gap | Fix |
|---|---|---|
| L1 (done 2026-12-13 in code, not yet built or tested on a device: bookings list/detail, check-in and out with guest ID, rooms, pods, earnings, property edit and add-room all call the real API; fake payouts and ratings removed; pod layout screen still local, payout request not available) | Partner mobile app uses generated local data; no screen calls `/pms/*`; check-in and out never reach the server | Rebuild its data layer on `/pms/today`, `/walk-in`, `/folios`, `/bookings/lookup` |
| L2 (done 2026-12-13 in code, not built on a device: a failed booking now shows the server's message, nothing is saved locally; payment failure leaves a pending booking and opens My Bookings) | Customer mobile can show a "confirmed" booking that does not exist on the server (local fallback when the API call fails) | Remove the fallback; show a retry state |
| L3 (done 2026-12-13 in code: each pod is checked with /availability/pod for the chosen start and length, booked pods show occupied) | Mobile pod availability is fake; no availability API call | Use `/availability/*` as the web does |
| L4 (done 2026-12-13 in code: coupon applied through the quote API; hardcoded list and the fake WEEKEND30 deal removed) | Coupons: admin creates them, web and mobile use hardcoded lists | One server validation endpoint |
| L5 (partly done 2026-12-13: mobile checkout shows the server quote; copies of the multipliers still exist in web and pms-service) | Pod price multipliers are copied into booking service, web, mobile and now pms-service | Return the price from the quote API and delete the copies |
| L6 (done 2026-12-13 in code: SecureStore, refresh on 401, api.naploo.com default) | Investor app: no refresh token, token in AsyncStorage, base URL points at the apex domain | Secure store, refresh, `api.` host |
| L7 | Admin "Pod sets", "Rooms", "Locations", "Commissions" tabs are empty because no admin endpoints feed them | Add the endpoints or hide the tabs |

## P2: parity with open-source and commercial PMS

Compared against feature lists of QloApps (PMS, booking engine, hotel website, front-desk calendar,
housekeeping, invoicing and taxes, staff, several payment gateways, walk-in booking, email
notifications, channel manager as an add-on), Kamra PMS (front desk, booking engine, folios and
tax billing, housekeeping, POS) and Minical. These come from directory pages and project wikis,
not from reading their code, so treat them as a checklist, not a spec.

| Area | Naploo today | Gap |
|---|---|---|
| Rate plans, seasonal and weekend pricing, min stay, blackout dates | Single hourly or nightly rate; multi-hour pack discount in code | Rate calendar per unit with rules |
| Channel manager | OTA API keys and an `/ota/v1` endpoint exist | Two-way sync, mapping UI, error log |
| Front-desk calendar | Calendar page exists | Drag to move or extend a stay, tape chart view |
| Housekeeping | Status board | Task assignment, checklists, auto "dirty" on checkout |
| Staff roles | Roles exist | Per-module permissions, audit log |
| Taxes | Tax config page; default 12% GST now applies when empty | HSN or SAC, GST slabs by rate, GSTR export |
| Email and SMS templates | None | Editable templates per event |
| Cancellation and no-show policy | Fixed 100/50/0 rule | Per property policy and fee |
| Reports | Basic reports | Occupancy, ADR, RevPAR, cash book, export |
| Multi-property and groups | One hotel per partner user | Chains and shared staff |
| Multi-language | None | Hindi first |
| Promotions and loyalty | Hardcoded coupons, loyalty page | Rules engine, wallet |

## P3: polish and content (from the test runs)

- Test pod "Naploo Demo Pod (₹10 Test)", Sea View Homestay and Comfy Home Stay are public, against the pod-first rule.
- Investor page title still claims "25-40% ROI".
- Salary page uses `prompt()` and `alert()`; concierge uses dynamic Tailwind class names that may not be generated.
- Partner portal login page inherits the "List your property" title.
- Earnings page has hardcoded commission and GST percentages in its copy.
- "Pay at property" bookings stay `pending` until the desk checks the guest in.

## Security pass, 2026-12-12 (commit d7cda6d)

Verified live on naploo.com with the test customer and test vendor: a customer gets 403 when
checking in or confirming a booking, 403 on refunds and on partner endpoints; the vendor still
reads its own bookings, folio and rooms (200) and gets 403 for another property's bookings.
Still open from that group: **rotate the keys in the old `.env.bak.20260606_212417`** (it is
untracked now but remains in git history), S5, S6, S8 to S12.

## Fixed during the 2026-12-12 test run

Walk-in billing (GST, discount, overpay), readable confirmation and invoice banners, admin Approve button,
editable property profile, guest name and unit on front-desk lists, booking lookup by ID or phone,
folio opened at check-in for online bookings, "collect and check out" routing, booked pods and rooms
shown on the property page before checkout, ownership and state checks on pms check-in and check-out,
folio quantity times rate matches amount.

## Suggested order

1. S1 to S4, S7 (one focused security pass, about 2 to 3 days).
2. F1, F2, F3, F4 (notifications, unlock OTP, expiry, no double booking).
3. F5, F6, F8, F9 (search truth, reviews, invoices, ID capture).
4. L1 to L4 (mobile apps on the real API).
5. F10, F11, F12, then P2 items by what hotels ask for.
