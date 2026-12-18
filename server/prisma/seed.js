import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const categories = [
  { name: 'Education', slug: 'education' },
  { name: 'Health', slug: 'health' },
  { name: 'Environment', slug: 'environment' },
  { name: 'Community', slug: 'community' },
  { name: 'Technology', slug: 'technology' },
  { name: 'Arts & Culture', slug: 'arts-culture' },
  { name: 'Emergency Relief', slug: 'emergency-relief' },
  { name: 'Other', slug: 'other' },
];

async function main() {
  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: category,
    });
  }
  console.log(`Seeded ${categories.length} categories.`);

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (adminEmail && adminPassword) {
    const existing = await prisma.user.findUnique({ where: { email: adminEmail } });

    if (!existing) {
      await prisma.user.create({
        data: {
          name: 'Administrator',
          email: adminEmail,
          passwordHash: await bcrypt.hash(adminPassword, 10),
          role: 'ADMIN',
        },
      });
      console.log(`Created admin account ${adminEmail}.`);
    } else if (existing.role !== 'ADMIN') {
      await prisma.user.update({
        where: { email: adminEmail },
        data: { role: 'ADMIN' },
      });
      console.log(`Promoted existing account ${adminEmail} to ADMIN.`);
    } else {
      console.log(`Admin account ${adminEmail} already exists.`);
    }
  } else {
    console.log('ADMIN_EMAIL/ADMIN_PASSWORD not set; skipping admin seed.');
  }
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
