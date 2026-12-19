# Pod operating models (final table)

Status: rates are Naploo's proposal. Saved per pod set, so each deal can differ inside the allowed range.
A pod set with no model saved keeps the old split (Naploo 40%), nothing changes until admin assigns one.

"Fee" is Naploo's cut of the booking amount before GST. The rest is the owner/operator share.

| Model | Key | Pods owned by | Run by | Naploo fee (default, range) | Owner share paid to |
|---|---|---|---|---|---|
| Marketplace (FOFO) | `marketplace` | Hotel | Hotel | 15% (10 to 20) | Hotel |
| Naploo managed (FOCO) | `foco` | Hotel or investor | Naploo | 50% (30 to 50), Naploo pays the running cost, minimum monthly fee applies | Hotel or investor |
| Investor lease | `lease` | Investor | Naploo | 40% (40 to 65) | Investor (60% share by default, 3x target applies) |
| Naploo pods, hotel runs (COFO) | `cofo` | Naploo | Hotel | 60% (50 to 65) | Hotel (operator share) |
| Naploo owned and run (COCO) | `coco` | Naploo | Naploo | 90% (85 to 95) | Hotel (rent for the space) |

Example, one booking of Rs 1,000 before GST:

| Model | Naploo | Owner/operator |
|---|---|---|
| Marketplace | 150 | 850 |
| Naploo managed | 500 | 500 |
| Investor lease | 400 | 600 |
| COFO | 600 | 400 |
| COCO | 900 | 100 |

## How it works in the system
- `pod_sets.operating_model` and `pod_sets.platform_fee_percent` (added automatically on service start).
- Booking quote, PMS walk-in and admin settlements all read the saved fee through `services/_shared/models.ts`.
- Admin API: `GET /admin/pod-models` lists models and pod sets with their effective fee; `PUT /admin/pod-sets/:id/model` with `{ model, feePercent }` sets it (model `null` goes back to the old split). A fee outside the model's range is rejected.
- Partner settlements pay the hotel its share for ownership `partner`, and for Naploo-owned pods when the model is COFO or COCO. Investor-owned pods are paid through the investor settlement.
- Room bookings are unchanged (hotel 82%, Naploo 18%).

## Open decisions
1. Confirm the default fee for each model above.
2. Distributor stream C (BIDUA doc 30) is a share of Naploo's fee, so it moves with these rates. At a 15% marketplace fee it is about 40% of the figure shown there at 40%.
3. Online-only (OTA) room bookings still use a fixed 82/18.

## Owner-funded pods (Marketplace model): fee by booking source

Applies only to pod sets whose model is **Marketplace**. Every other model (Pod owner lease, FOCO, COFO, COCO) and pod sets with no model keep their fixed fee, whatever the booking source.

| Booking came from | First 5 years from install date | After 5 years |
|---|---|---|
| Naploo website, app or OTA channel | model fee (default 15%) | 18% |
| Walk-in, phone, hotel's own site | 10% | 0% |

- The 5-year clock starts at the pod set's install date (set in Admin, Pod models). With no install date it starts at the pod set's created date.
- Source is stored on each booking (`bookings.source`, `platform_fee_percent`, `fee_model`). Customer bookings are always `naploo_web` or `naploo_app`. Front desk bookings are `walk_in` unless marked `phone_direct`, `hotel_website` or `partner_portal`.
- Distributor: 20% of Naploo's fee on that pod set's bookings (Gold 25%), only inside the 5-year term, booked when the booking is paid online or checked out at the desk. A cancelled booking reverses its unpaid share. Tables: `distributors`, `distributor_ledger`; link on `pod_sets.distributor_id`.
- A pod set sold by a distributor is marked `sold_via_distributor`, so the sales team tail does not apply to it.
- Not built yet: monthly fee statements and GST invoices to hotels, distributor payouts and portal, booking audit log, mandatory source dropdown in the PMS screens, fee collection on walk-ins by invoice.

## Listing partner (hotel that already has pods)

For hotels whose pods did not come through a BIDUA distributor. Naploo charges only on bookings it brings.

| Booking came from | Fee |
|---|---|
| Naploo website, app or OTA channel | 18% (model default, allowed 15% to 20%) |
| Walk-in, phone, hotel's own | 0% |

No 5-year term, no distributor share, and the hotel does not have to record its own bookings. Agreement is 1 year, renewing, 30 days' notice. Select the model "Listing partner (existing pods)" per pod set in Admin, Pod models. Decided 2026-12-17.

## Minimum monthly fee (FOCO and Pod owner lease) - decided 19 Dec 2026, built, not deployed
- Naploo pays the running cost of these pods, so each month it is due the higher of the model fee on bookings and Rs.15,000 per pod (per pod set override: `PUT /admin/pod-sets/:id/min-fee`).
- The calendar month of install is free. Check a finished month with `POST /admin/min-fee/run {month:"2026-12"}` or the button on Admin, Pod models. Result is stored in `min_fee_adjustments` (shortfall, applied, status). Running a month again does not change rows already taken from a payout.
- Partner settlement (hotel-owned FOCO) and investor settlement (pod owner lease) take open shortfalls out of the payout, oldest first, never below zero. The remainder stays open and carries to the next payout. A payout that goes to zero is saved as completed with Rs.0, so a re-run cannot deduct twice.
- Listed in `GET /admin/min-fee`. Fee is measured on `naploo_share` of checked-out bookings in the month.
