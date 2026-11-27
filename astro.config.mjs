// @ts-check
import { defineConfig, passthroughImageService } from 'astro/config';
import { existsSync, readdirSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

if (existsSync('.env')) loadEnvFile();
const onVercel = process.env.VERCEL === '1';
const allowedDomains = [{ hostname: '127.0.0.1' }, { hostname: 'localhost' }];
for (const origin of [
  process.env.ARTPROFILE_SITE_URL,
  process.env.VERCEL_URL && 'https://' + process.env.VERCEL_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL && 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL,
]) {
  if (!origin) continue;
  const site = new URL(origin);
  allowedDomains.push({ hostname: site.hostname, protocol: site.protocol.slice(0, -1), ...(site.port ? { port: site.port } : {}) });
}

const coverFiles = readdirSync(new URL('./public/book-covers/', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isFile() && /^[-a-z0-9_]+\.webp$/i.test(entry.name))
  .map((entry) => '/book-covers/' + entry.name);
const covers = [...new Set(coverFiles)].sort().map((url) => ({
  url, name: url.split('/').at(-1).replace(/\.webp$/i, '').replaceAll('-', ' '),
}));
export default defineConfig({
  adapter: onVercel ? vercel() : node({ mode: 'standalone', bodySizeLimit: 4 * 1024 * 1024 }),
  image: { service: passthroughImageService() },
  security: { allowedDomains },
  integrations: [react()],
  server: { port: 4323 },
  vite: {
    define: { __ARTPROFILE_COVERS__: JSON.stringify(covers) },
    plugins: [tailwindcss()]
  }
});
