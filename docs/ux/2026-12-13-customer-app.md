# Customer app portal theme review

Scope: `apps/mobile`, based on portal main `4e403a6`. Partner and investor apps are separate applications and are not changed in this patch.

## Changes

- Shared warm cream and forest green palette, serif headings, calmer cards, readable inputs and buttons with flexible heights.
- Home uses the portal lobby image and a fixed brand header. Location permission is requested from the location action rather than on arrival.
- Search reloads live inventory and supports pull to refresh. Saved stays opens an actual favorites filter.
- Property navigation stays visible while scrolling; rooms tab is hidden for properties without rooms. Back, share and save remain reachable in the header.
- Auth and booking forms retain usable keyboard interaction. Android back closes search sheets.
- Account notification action opens OS settings; personal information displays existing account data with a support action.
- Booking or payment API errors no longer fabricate a locally paid/confirmed booking.

## Build and review constraints

All dependency installation, TypeScript checks, Expo export and native Gradle builds run in `/home/awsclint/naploo-mobile-review` on the server. The Mac only edits/transfers source and receives the APK for device testing. Production web files are not used as build output.

## Verification

- Server TypeScript: passed.
- Server Android JS/Hermes export: passed.
- Native APK and device review: in progress.

Authenticated bookings, payment settlement and partner inventory availability require separate integration testing; this theme patch does not establish those as verified.
