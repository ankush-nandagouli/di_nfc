import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from './server/app.ts';
import { env } from './server/config/env.ts';
import { runMigrations } from './server/db/migrate.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function bootstrap() {
  if (env.isDatabaseConfigured) {
    try {
      await runMigrations();
      console.log('Supabase PostgreSQL schema verified.');
    } catch (err) {
      console.error('Database migration warning:', err instanceof Error ? err.message : err);
    }
  } else {
    console.warn('DATABASE_URL is not set — database routes will return errors until configured.');
  }

  const app = createApiApp();

  // Self-heal any browser tab with a previously registered dev service worker
  app.get('/dev-sw.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(
      `self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>{e.waitUntil((async()=>{const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)));await self.registration.unregister();const cs=await self.clients.matchAll({type:'window'});for(const c of cs)c.navigate(c.url);})());});`,
    );
  });

  if (env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(env.PORT, env.HOST, () => {
    console.log(`DI NFC server running at http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start DI NFC server:', err);
  process.exit(1);
});
