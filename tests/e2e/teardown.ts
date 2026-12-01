import { execSync } from 'node:child_process';
import { E2E_DB } from '../../config/dev_config';

/** Stops the e2e database server that playwright.config.ts started. */
export default function teardown() {
  try {
    execSync(`npx prisma dev stop ${E2E_DB.name}`, { stdio: 'ignore' });
  } catch {
    // Already stopped.
  }
}
