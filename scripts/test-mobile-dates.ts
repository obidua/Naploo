import assert from 'node:assert/strict';
import { formatDate, formatTime, formatDateTime, formatRelative, parseAppDate } from '../apps/mobile/src/utils';

// Run on the server with TZ=UTC bun scripts/test-mobile-dates.ts.
const sqlTimestamp = '2026-12-12 13:47:27.453921+00';
assert.equal(formatDate(sqlTimestamp), '12 Dec 2026');
assert.equal(formatTime(sqlTimestamp), '01:47 PM');
assert.equal(formatDateTime(sqlTimestamp), '12 Dec 2026, 01:47 PM');
assert.equal(parseAppDate(sqlTimestamp).toISOString(), '2026-12-12T13:47:27.453Z');
assert.equal(formatTime('2026-12-12 13:47:27.453921+05:30'), '08:17 AM');
assert.equal(formatDate('2026-12-12T13:47:27.453Z'), '12 Dec 2026');
assert.equal(formatDate('2026-12-12'), '12 Dec 2026');
for (const bad of ['', 'not-a-date', null, undefined, new Date(NaN)]) {
  for (const formatter of [formatDate, formatTime, formatDateTime, formatRelative]) {
    assert.equal(formatter(bad as any), '—');
  }
}
console.log('Mobile timestamp regressions passed (SQL, ISO, offsets, invalid/missing values).');
