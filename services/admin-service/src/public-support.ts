// Public support endpoints (reached through the gateway as /api/v1/support/*).
//   POST /public/enquiry    anyone: contact form and partner/investor/franchise enquiries
//   GET  /public/my-tickets  signed-in user: their own tickets
//   POST /public/my-tickets  signed-in user: raise a ticket
// Everything lands in support_tickets, which the admin Tickets screen already reads.
import { t } from 'elysia';
import { db } from '@naploo/db';
import { sql } from 'drizzle-orm';

const rows = (r: any): any[] => (Array.isArray(r) ? r : r?.rows ?? []);
const NOTIFY = process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3008';
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || '';

// Simple in-memory limits (one process): per email and overall, per hour.
const hits = new Map<string, number[]>();
function limited(key: string, max: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((x) => now - x < 3600_000);
  if (list.length >= max) { hits.set(key, list); return true; }
  list.push(now); hits.set(key, list);
  return false;
}

const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const refOf = (id: string) => 'TK-' + id.replace(/-/g, '').slice(0, 8).toUpperCase();

const KINDS: Record<string, string> = { contact: 'Contact', partner: 'Partner enquiry', investor: 'Investor enquiry', franchise: 'Franchise enquiry' };

export function registerPublicSupport(app: any) {
  return app
    .post('/public/enquiry', async ({ body, set }: any) => {
      const name = clean(body.name, 120), email = clean(body.email, 160), phone = clean(body.phone, 30);
      const message = clean(body.message, 4000), kind = KINDS[body.kind] ? body.kind : 'contact';
      if (name.length < 2) { set.status = 400; return { success: false, message: 'Enter your name' }; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { set.status = 400; return { success: false, message: 'Enter a valid email address' }; }
      if (phone && phone.replace(/\D/g, '').length < 10) { set.status = 400; return { success: false, message: 'Enter a valid phone number' }; }
      if (message.length < 5) { set.status = 400; return { success: false, message: 'Tell us a little more in the message' }; }
      if (limited('all', 60) || limited('e:' + email.toLowerCase(), 3)) {
        set.status = 429; return { success: false, message: 'Too many messages. Please try again in an hour.' };
      }
      const subject = clean(`[${KINDS[kind]}] ${body.subject || name}`, 200);
      const extra = clean(body.details, 2000);
      const text = [`From: ${name}`, `Email: ${email}`, phone && `Phone: ${phone}`, extra && `Details: ${extra}`, '', message].filter((x) => x !== '' && x !== false).join('\n');
      const r = await db.execute(sql`INSERT INTO support_tickets (subject, body, priority) VALUES (${subject}, ${text}, ${'normal'}) RETURNING id`);
      const id = rows(r)[0].id as string;
      if (SUPPORT_EMAIL) {
        const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string));
        fetch(`${NOTIFY}/notify/email`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: SUPPORT_EMAIL, subject: `New ${KINDS[kind].toLowerCase()} ${refOf(id)}`, html: `<pre style="font-family:inherit">${esc(text)}</pre>` }),
        }).catch(() => {});
      }
      set.status = 201;
      return { success: true, reference: refOf(id) };
    }, {
      body: t.Object({
        kind: t.Optional(t.String()), name: t.String(), email: t.String(), phone: t.Optional(t.String()),
        subject: t.Optional(t.String()), message: t.String(), details: t.Optional(t.String()),
      }),
    })

    .get('/public/my-tickets', async ({ headers, set }: any) => {
      const uid = headers['x-user-id'];
      if (!uid) { set.status = 401; return { success: false, message: 'Sign in to see your tickets' }; }
      const r = await db.execute(sql`
        SELECT t.id, t.subject, t.body, t.priority, t.status, t.created_at, t.updated_at, b.booking_number
        FROM support_tickets t LEFT JOIN bookings b ON b.id = t.booking_id
        WHERE t.user_id = ${uid} ORDER BY t.created_at DESC LIMIT 100`);
      return { success: true, tickets: rows(r).map((x) => ({ ...x, reference: refOf(x.id) })) };
    })

    .post('/public/my-tickets', async ({ headers, body, set }: any) => {
      const uid = headers['x-user-id'];
      if (!uid) { set.status = 401; return { success: false, message: 'Sign in to raise a ticket' }; }
      const subject = clean(body.subject, 160), description = clean(body.description, 4000);
      if (subject.length < 3 || description.length < 5) { set.status = 400; return { success: false, message: 'Add a subject and a description' }; }
      if (limited('u:' + uid, 10)) { set.status = 429; return { success: false, message: 'Too many tickets. Please try again in an hour.' }; }
      const priority = ({ low: 'low', medium: 'normal', high: 'high', urgent: 'urgent' } as Record<string, string>)[body.priority || 'medium'] || 'normal';
      let bookingId: string | null = null;
      const bn = clean(body.bookingNumber, 30).toUpperCase();
      if (bn) {
        const b = rows(await db.execute(sql`SELECT id FROM bookings WHERE booking_number = ${bn} AND user_id = ${uid} LIMIT 1`))[0];
        bookingId = b?.id ?? null;
      }
      const cat = clean(body.category, 30);
      const text = `${cat ? `Category: ${cat}\n` : ''}${bn && !bookingId ? `Booking mentioned: ${bn}\n` : ''}\n${description}`.trim();
      const r = await db.execute(sql`INSERT INTO support_tickets (user_id, booking_id, subject, body, priority) VALUES (${uid}, ${bookingId}, ${subject}, ${text}, ${priority}) RETURNING id`);
      const id = rows(r)[0].id as string;
      set.status = 201;
      return { success: true, reference: refOf(id) };
    }, {
      body: t.Object({
        category: t.Optional(t.String()), subject: t.String(), description: t.String(),
        priority: t.Optional(t.String()), bookingNumber: t.Optional(t.String()),
      }),
    });
}
