// Browser origins allowed to call the public API. Mobile apps send no Origin header, so they are unaffected.
// Add more with CORS_ORIGINS="https://a.example,https://b.example".
const extra = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);

export const ALLOWED_ORIGINS: (string | RegExp)[] = [
  /^https:\/\/([a-z0-9-]+\.)*naploo\.com$/,
  ...(process.env.NODE_ENV === 'production' ? [] : [/^http:\/\/(localhost|127\.0\.0\.1):\d+$/]),
  ...extra,
];
