/**
 * Create ONE clearly-labelled test vendor for end-to-end testing of the partner
 * workspace: a partner-role user plus a PENDING partner record. The vendor lists
 * their own pods and rooms through the partner workspace after an admin approves
 * the record, and signs in with the phone OTP on /login.
 *
 * Idempotent (matched by phone). Remove it afterwards from the admin panel or with:
 *   bun run scripts/seed-test-vendor.ts --remove
 *
 * Run on the server, with DATABASE_URL in the environment:
 *   cd /home/awsclint/Naploo && set -a && . ./.env && set +a && bun run scripts/seed-test-vendor.ts
 */
import { eq } from 'drizzle-orm';
import { db } from '../packages/db/src/client';
import { users } from '../packages/db/src/schema/users';
import { partners } from '../packages/db/src/schema/partners';

const PHONE = '+919000000777';
const EMAIL = 'test.vendor@example.com';
const BUSINESS = 'TEST Vendor Pod Hotel (delete me)';

async function main() {
  const [existing] = await db.select().from(users).where(eq(users.phone, PHONE));

  if (process.argv.includes('--remove')) {
    if (existing) {
      await db.delete(partners).where(eq(partners.userId, existing.id));
      await db.delete(users).where(eq(users.id, existing.id));
      console.log('Removed test vendor');
    }
    process.exit(0);
  }

  let owner = existing;
  if (!owner) {
    [owner] = await db
      .insert(users)
      .values({ phone: PHONE, email: EMAIL, firstName: 'Test', lastName: 'Vendor', role: 'partner', status: 'active' })
      .returning();
    console.log('Created test vendor user', owner.id);
  }

  const [partner] = await db.select().from(partners).where(eq(partners.userId, owner.id));
  if (!partner) {
    const [p] = await db
      .insert(partners)
      .values({
        userId: owner.id,
        businessName: BUSINESS,
        businessType: 'hotel',
        partnershipModel: 'without_investment',
        address: '1 Test Street',
        city: 'Bangalore',
        state: 'Karnataka',
        pincode: '560001',
        contactPerson: 'Test Vendor',
        contactPhone: PHONE,
        contactEmail: EMAIL,
        status: 'pending',
        description: 'Test vendor for end-to-end checks. Not a real property.',
      })
      .returning();
    console.log('Created pending partner', p.id);
  } else {
    console.log('Partner already exists', partner.id, partner.status);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error('Seed failed:', e);
  process.exit(1);
});
