# Portal UX and scrolling review — 12 December 2026

Based on production `b960740`, including Claude's redesigned pages and viewport-safe sticky panels. The original local checkout and its uncommitted changes were preserved. All seven images in `images from gpt` were inspected as visual references; the existing cream/green portal design was retained.

## Coverage

- 76 routes, each at 1440px and 390px, with top/middle/bottom scrolling: 152 viewport checks per pass.
- Includes the real public test-property detail page. Other dynamic identifiers are not exhaustively enumerated.
- Public pages were rendered and inspected. Partner, investor and customer account routes were checked for their unauthenticated redirects; protected account workflows were reviewed in source, not exercised as a signed-in user.
- No payments, bookings, cancellations, contact submissions or administrative writes were performed.
- Machine-readable baseline and production-build findings are in `2026-12-12-route-audit.json`.

## Changes

| Area | Observed problem | Result |
| --- | --- | --- |
| Shared mobile header | Page padding enlarged the sticky header and hid navigation beneath it | Header now inherits typography without page padding |
| Long public pages | Users had to scroll back through long sections | Horizontally scrollable section links remain below the header, highlight the current section, and respect anchor offsets |
| Search | Search context disappeared; long filters needed viewport-safe access | Sticky compact search summary, edit-search link and stay-type controls; filters fit and scroll within the available viewport |
| Mobile filters | Background scrolling and keyboard escape/focus were unmanaged | Body scroll lock, focus containment, Escape dismissal and focus restoration |
| Property | Single-photo galleries left empty columns; booking controls preceded the entire mobile detail page | Full single-photo gallery, section links, sticky accommodation tabs and an accessible mobile booking shortcut |
| Booking journey | A shortcut back to an already-visible panel was redundant | Action changes to return to stay options when the booking panel is visible |
| My bookings | Group tabs scrolled away | Upcoming/past group controls stay visible within the booking section |
| Mobile navigation | Emoji icons and two links to the same discovery page; unrelated auth storage | Consistent line icons, distinct My bookings link and shared authentication store |
| Locations/support | City cards lost the destination; repeated search forms did not expose proper overnight dates; help topics were plain text | City-specific links, shared hourly/overnight search, Help-to-FAQ queries and a recoverable FAQ empty state |
| ERP | Date/action toolbars overflowed at 390px | Wrapping controls and bounded date inputs |
| Accessibility | Sticky headers covered anchors; motion and iOS form zoom were inconsistent | Shared scroll margins, reduced-motion support, mobile 16px controls and menu Escape handling |
| Partner workspace | Long navigation and wide grid children could overflow | Viewport-bounded sidebar and shrinkable content column |

## Live hydration fix

The public press, privacy and cookie pages produced React hydration errors. Production HTML contained Cloudflare `__cf_email__` replacements. Adding `no-transform` to the Naploo HTML response header stopped this rewriting; subsequent live browser checks reported zero hydration errors on all three routes. The application header configuration also records the directive.

Only the Naploo HTML cache header was changed in `/etc/nginx/sites-available/naploo`; the original file was backed up, `nginx -t` passed and nginx was reloaded. Cloudflare documents this directive in its [email obfuscation guidance](https://developers.cloudflare.com/waf/tools/scrape-shield/email-address-obfuscation/).

## Verification

- Production build passed compilation, type checking and generation of all 79 static pages.
- Production-build route pass: 76 routes, zero horizontal overflows, broken loaded images or browser JavaScript errors in the measured checks.
- Interaction checks: sticky search geometry; filter Escape and body-scroll restoration; mobile booking jump; section-anchor visibility; city-link parameters; overnight checkout field; Help-to-FAQ search; FAQ reset; both ERP mobile toolbars.
- Screenshots were inspected for search, property and partner scroll positions. This review does not establish real availability or certify payment processing.
