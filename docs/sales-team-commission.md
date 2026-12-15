# Sales team commission (final)

Status: rates approved by the owner on 2026-12-15 (20/5/3 on profit, plus Naploo tail).
The team is Naploo/BIDUA's own commission-based marketing team, three levels of one reporting line.
It is not a referral chain: members do not recruit each other for pay, they are hired by the company.

## Levels
| Level | Role | Reports to |
|---|---|---|
| 1 | Field executive | Coordinator |
| 2 | Coordinator | Team leader |
| 3 | Team leader | Company |

## A. Hardware commission (BIDUA pod sale)
Paid on the profit of the model sold (sell price minus landed cost), once, after the customer's payment clears.

| Level | Share of profit |
|---|---|
| Field executive (closes the sale) | 20% |
| Coordinator (their executive's sale) | 5% |
| Team leader (their team's sale) | 3% |
| **Total** | **28%** (BIDUA keeps 72%, under the 40% channel cap) |

Per pod, using current profit (doc 30, after the cost hike):

| Pod | Profit | Exec 20% | Coord 5% | Leader 3% |
|---|---|---|---|---|
| Medium Single W Flagship | 7,300 | 1,460 | 365 | 219 |
| GALAXY single | 10,600 | 2,120 | 530 | 318 |
| ABS Flagship single | 12,500 | 2,500 | 625 | 375 |

## B. Naploo tail (booking commission on the pods they sold)
A share of Naploo's fee on every booking of a pod the team sold, for 24 months from the pod's install date (clock runs per pod).

| Level | Share of Naploo's fee |
|---|---|
| Field executive | 10% |
| Coordinator | 2% |
| Team leader | 1% |
| **Total** | **13%** (Naploo keeps 87%) |

Example, metro pod at the planning assumption (Naploo fee about Rs 2,574 a month at a 40% fee): executive Rs 257 a month, Rs 6,178 over 24 months; coordinator Rs 51 and Rs 1,236; leader Rs 26 and Rs 618. At a 15% marketplace fee, multiply by 15/40.
These are planning figures, not promises. They depend on how many nights Naploo actually books.

## Rules
1. **Cap:** hardware payout on one pod never exceeds 40% of that model's profit.
2. **Distributor territories:** if a distributor closes the sale (doc 30), the distributor earns Streams A to C and the team earns no hardware commission and no tail on that pod, so the cap and Naploo's 75% floor hold. A lead the company routes to a distributor can earn the executive a flat finder fee, amount to be set separately.
3. **Attribution:** each pod serial number is tagged to the executive at invoicing. The tag follows the pod, including a resale.
4. **Refunds:** hardware commission is reversed if the order is cancelled or refunded within 30 days. Tail follows Naploo's fee after refunds.
5. **Payout:** monthly by the 10th with a statement, through the payout flow (type `team`). TDS 194H at 2% and GST on commission where the member is GST registered, confirm with the CA.
6. **Leaving the company:** hardware commission already earned is paid. Tail stops on the last day and returns to Naploo (proposed default, owner to confirm).
7. **Pay on real sales only.** No commission for adding a team member, and no joining fee.
8. **Contract:** every member signs an employee or agent agreement before the first payout.

## What the system needs (not built yet)
- `sales_team_members` (user, role, parent member, active, joined, left).
- `pod_sets.sold_by_member_id` and `sold_at` (attribution and the 24 month clock).
- A tail ledger row per booking on a tagged pod (member, booking, Naploo fee, share), reversed on refund.
- Monthly settlement per member into `payouts` with type `team`, same bank and verification flow as investors and partners.
- Hardware commission entries come from BIDUA's order system (profit is known there), entered or imported once per sale.
