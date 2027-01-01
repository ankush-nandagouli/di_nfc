/**
 * Standalone PostgreSQL seed script (run with: npx tsx prisma/seed.ts)
 * Reads admin password from SEED_ADMIN_PASSWORD env var — never hardcodes secrets.
 */
import crypto from 'crypto';

async function main() {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@dakshyaminnovations.in';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (!adminPassword || adminPassword.length < 12) {
    throw new Error('Set SEED_ADMIN_PASSWORD (min 12 chars) before running seed.');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(adminPassword, salt, 64).toString('hex');
  const passwordHash = `scrypt:${salt}:${hash}`;

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: 'SUPER_ADMIN', isActive: true },
    create: {
      name: 'Platform Super Admin',
      email: adminEmail,
      passwordHash,
      role: 'SUPER_ADMIN',
      isActive: true,
      emailVerifiedAt: new Date(),
    },
  });

  console.log(`Seeded Super Admin account: ${adminEmail}`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
