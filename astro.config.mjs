// @ts-check
import { defineConfig } from 'astro/config';
import { existsSync, readdirSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import artworkWebp, { webpArtworkUrl } from './scripts/artwork-webp.mjs';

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
  .filter((entry) => entry.isFile())
  .map((entry) => {
    const url = '/book-covers/' + entry.name;
    return /^[-a-z0-9_]+\.webp$/i.test(entry.name) ? url : webpArtworkUrl(url);
  })
  .filter((url) => url.startsWith('/artwork-webp/') || /^\/book-covers\/[-a-z0-9_]+\.webp$/i.test(url));
const covers = [...new Set(coverFiles)].sort().map((url) => ({
  url, name: url.split('/').at(-1).replace(/\.webp$/i, '').replaceAll('-', ' '),
}));
export default defineConfig({
  adapter: onVercel ? vercel() : node({ mode: 'standalone', bodySizeLimit: 17 * 1024 * 1024 }),
  security: { allowedDomains },
  integrations: [react(), artworkWebp()],
  server: { port: 4323 },
  vite: {
    define: { __ARTPROFILE_COVERS__: JSON.stringify(covers) },
    plugins: [tailwindcss()]
  }
});
