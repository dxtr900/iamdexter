import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const skip = new Set(['dist', 'node_modules', '.git', '.vercel', 'quotations', 'api', 'scripts', 'lib']);

function parseEnvFile(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

async function loadFileEnv() {
  const fromFile = {};
  for (const name of ['.env.local', '.env']) {
    try {
      Object.assign(fromFile, parseEnvFile(await readFile(join(root, name), 'utf8')));
    } catch {
      // optional
    }
  }
  return fromFile;
}

const fileEnv = await loadFileEnv();

await rm(dist, { recursive: true, force: true });
await mkdir(dist);

for (const name of await readdir(root)) {
  if (skip.has(name) || name.startsWith('.env')) continue;
  await cp(join(root, name), join(dist, name), { recursive: true });
}

const posthogConfig = {
  token:
    process.env.POSTHOG_PROJECT_TOKEN ||
    process.env.POSTHOG_PROJECT_API_KEY ||
    fileEnv.POSTHOG_PROJECT_TOKEN ||
    fileEnv.POSTHOG_PROJECT_API_KEY ||
    '',
  host: process.env.POSTHOG_HOST || fileEnv.POSTHOG_HOST || '',
  isProduction: process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production',
};
const posthogConfigTag = `<script>window.__POSTHOG_CONFIG__=${JSON.stringify(posthogConfig)};</script>`;

for (const page of ['index.dc.html', 'Projects-admin.dc.html']) {
  const path = join(dist, page);
  const html = await readFile(path, 'utf8');
  await writeFile(path, html.replace('<script defer src="posthog-init.js"></script>', `${posthogConfigTag}\n  <script defer src="posthog-init.js"></script>`));
}

if (posthogConfig.token && posthogConfig.host) {
  console.log('Built static site to dist/ with PostHog (quotations stay off the public file host).');
} else {
  console.warn('Built static site to dist/ without PostHog — set POSTHOG_PROJECT_TOKEN and POSTHOG_HOST.');
}
