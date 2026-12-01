import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Prisma 7 doesn't read .env by itself. Vercel sets real environment variables, so the file is
// optional; values already in the environment win.
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // `prisma generate` doesn't connect, so an empty URL is fine there (e.g. during npm install).
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
