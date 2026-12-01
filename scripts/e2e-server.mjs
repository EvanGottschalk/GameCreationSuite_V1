// Starts everything the e2e tests run against, as one process tree that Playwright stops at the end:
//   1. the e2e database (`prisma dev`, in the foreground: `--detach` ignores the port options),
//   2. waits until it answers a query (a bare TCP probe crashes the PGlite-based server),
//   3. applies any missing migrations (`migrate deploy`, which never deletes data; tests don't
//      need an empty database because each one gets its own owner), then
//   4. the Next.js dev server.
// Usage (from playwright.config.ts, with DATABASE_URL set):
//   node scripts/e2e-server.mjs <name> <port> <dbPort> <shadowDbPort>
import { spawn, spawnSync } from 'node:child_process';
import pg from 'pg';

const [name, port, dbPort, shadowDbPort] = process.argv.slice(2);
const children = [];

function run(command, { wait = true } = {}) {
  const child = spawn(command, { shell: true, stdio: 'inherit' });
  children.push(child);
  if (!wait) return child;
  return new Promise((resolve, reject) => {
    child.once('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${command} → ${code}`)),
    );
  });
}

// Stops each child with everything it started. On Windows, kill() would end only the shell and
// leave the database running, so the whole tree is ended with taskkill.
function stopAll() {
  for (const child of children) {
    if (child.exitCode !== null || !child.pid) continue;
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill();
    }
  }
}
process.on('SIGINT', () => (stopAll(), process.exit(0)));
process.on('SIGTERM', () => (stopAll(), process.exit(0)));

async function waitForDatabase(timeoutMs = 90_000) {
  const started = Date.now();
  for (;;) {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    try {
      await client.connect();
      await client.query('SELECT 1');
      await client.end();
      return;
    } catch {
      await client.end().catch(() => undefined);
      if (Date.now() - started > timeoutMs) throw new Error('The e2e database did not start.');
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}

// Starts the database. A run that was stopped hard leaves a lock file that `prisma dev` treats as
// stale only after a few seconds, so an early exit is retried a few times before giving up.
async function startDatabase(attempts = 4, retryAfterMs = 12_000) {
  for (let attempt = 1; ; attempt += 1) {
    const db = run(
      `npx prisma dev --name ${name} --port ${port} --db-port ${dbPort} --shadow-db-port ${shadowDbPort}`,
      { wait: false },
    );
    const exited = new Promise((resolve) => db.once('exit', (code) => resolve(code)));
    const outcome = await Promise.race([waitForDatabase().then(() => 'up'), exited]);
    if (outcome === 'up') {
      db.once('exit', (code) => {
        console.error(`The e2e database stopped (${code}).`);
        stopAll();
        process.exit(1);
      });
      return;
    }
    if (attempt >= attempts) throw new Error(`The e2e database didn't start (${outcome}).`);
    console.error(`The e2e database exited (${outcome}); retrying in ${retryAfterMs / 1000} s.`);
    await new Promise((r) => setTimeout(r, retryAfterMs));
  }
}

try {
  await startDatabase();
  await run('npx prisma migrate deploy');
  const app = run('npm run dev', { wait: false });
  app.once('exit', (code) => {
    stopAll();
    process.exit(code ?? 0);
  });
} catch (error) {
  console.error(error);
  stopAll();
  process.exit(1);
}
