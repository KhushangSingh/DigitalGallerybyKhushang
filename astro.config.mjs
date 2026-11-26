// @ts-check
import { defineConfig } from 'astro/config';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import node from '@astrojs/node';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import artworkWebp from './scripts/artwork-webp.mjs';

if (existsSync('.env')) loadEnvFile();
const allowedDomains = [{ hostname: '127.0.0.1' }, { hostname: 'localhost' }];
if (process.env.ARTPROFILE_SITE_URL) {
  const site = new URL(process.env.ARTPROFILE_SITE_URL);
  allowedDomains.push({ hostname: site.hostname, protocol: site.protocol.slice(0, -1), ...(site.port ? { port: site.port } : {}) });
}
export default defineConfig({
  adapter: node({ mode: 'standalone', bodySizeLimit: 17 * 1024 * 1024 }),
  security: { allowedDomains },
  integrations: [react(), artworkWebp()],
  server: { port: 4323 },
  vite: {
    plugins: [tailwindcss()]
  }
});
