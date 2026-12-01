import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const skip = new Set(['dist', 'node_modules', '.git', '.vercel', 'quotations', 'api', 'scripts', 'lib']);

await rm(dist, { recursive: true, force: true });
await mkdir(dist);

for (const name of await readdir(root)) {
  if (skip.has(name) || name.startsWith('.env')) continue;
  await cp(join(root, name), join(dist, name), { recursive: true });
}

const posthogConfig = {
  token: process.env.POSTHOG_PROJECT_TOKEN || '',
  host: process.env.POSTHOG_HOST || '',
  isProduction: process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production',
};
const posthogConfigTag = `<script>window.__POSTHOG_CONFIG__=${JSON.stringify(posthogConfig)};</script>`;

for (const page of ['index.dc.html', 'Projects-admin.dc.html']) {
  const path = join(dist, page);
  const html = await readFile(path, 'utf8');
  await writeFile(path, html.replace('<script defer src="posthog-init.js"></script>', `${posthogConfigTag}\n  <script defer src="posthog-init.js"></script>`));
}

console.log('Built static site to dist/ (quotations stay off the public file host).');
