import * as bcrypt from 'bcrypt';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';

async function migrate(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  const client = new Client({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes('railway') ? { rejectUnauthorized: false } : undefined,
  });
  await client.connect();

  try {
    await client.query(readFileSync(join(process.cwd(), 'migrations', '001_initial_schema.sql'), 'utf8'));
    await client.query(readFileSync(join(process.cwd(), 'migrations', '002_seed_tashkent_data.sql'), 'utf8'));

    const ownerEmail = (process.env.SEED_OWNER_EMAIL ?? 'owner@navbat.uz').trim().toLowerCase();
    const ownerPassword = process.env.SEED_OWNER_PASSWORD ?? 'NavbatOwner#2026!';
    const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'control@navbat.uz').trim().toLowerCase();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'NavbatAdmin#2026!';

    const [ownerHash, adminHash] = await Promise.all([
      bcrypt.hash(ownerPassword, 12),
      bcrypt.hash(adminPassword, 12),
    ]);

    await client.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'OWNER')
       ON CONFLICT (email) DO UPDATE
       SET full_name = EXCLUDED.full_name,
           phone = EXCLUDED.phone,
           password_hash = EXCLUDED.password_hash,
           role = 'OWNER'`,
      ['Navbat Owner', ownerEmail, '+998901234567', ownerHash],
    );

    await client.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'ADMIN')
       ON CONFLICT (email) DO UPDATE
       SET full_name = EXCLUDED.full_name,
           phone = EXCLUDED.phone,
           password_hash = EXCLUDED.password_hash,
           role = 'ADMIN'`,
      ['Navbat Administrator', adminEmail, '+998909990001', adminHash],
    );

    await client.query(
      'SELECT set_config($1, $2, false)',
      ['navbat.seed_owner_email', ownerEmail],
    );
    await client.query(
      readFileSync(join(process.cwd(), 'migrations', '003_seed_booking_catalog.sql'), 'utf8'),
    );
  } finally {
    await client.end();
  }
}

migrate().catch((error) => {
  console.error('Database migration failed:', error);
  process.exit(1);
});
