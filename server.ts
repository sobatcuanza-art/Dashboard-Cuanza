import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createApiApp, runWeeklyAutomationJob } from './server/app.ts';

const PORT = 3000;

async function startServer() {
  const app = createApiApp();

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CUANZA CMO server running on http://0.0.0.0:${PORT}`);
    setInterval(() => {
      void runWeeklyAutomationJob({
        forceTest: false,
        actorName: 'Penjadwal Senin Pagi WIB',
      });
    }, 60_000);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CUANZA CMO server:', err);
  process.exit(1);
});
