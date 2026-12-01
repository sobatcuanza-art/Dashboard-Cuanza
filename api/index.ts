import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../server/app.ts';
import {
  flushStoreToCloudIfDirty,
  isCloudStoreConfigured,
  syncStoreFromCloud,
} from '../server/store.ts';

const apiApp = createApiApp();

function normalizeVercelApiUrl(rawUrl: string | undefined): string {
  const original = rawUrl || '/api';
  try {
    const parsed = new URL(original, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__apiPath');
    if (rewrittenPath !== null) {
      parsed.searchParams.delete('__apiPath');
      if (
        parsed.pathname === '/api/index' ||
        parsed.pathname === '/api/index.ts' ||
        parsed.pathname === '/api'
      ) {
        const cleanSegment = rewrittenPath.replace(/^\/+/, '');
        parsed.pathname = cleanSegment ? `/api/${cleanSegment}` : '/api';
      }
    } else if (
      parsed.pathname === '/api/index' ||
      parsed.pathname === '/api/index.ts'
    ) {
      parsed.pathname = '/api';
    }
    const qs = parsed.searchParams.toString();
    return qs ? `${parsed.pathname}?${qs}` : parsed.pathname;
  } catch {
    return original;
  }
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  try {
    req.url = normalizeVercelApiUrl(req.url);

    await syncStoreFromCloud();

    if (isCloudStoreConfigured()) {
      const origEnd = res.end.bind(res) as (...args: unknown[]) => ServerResponse;
      let flushed = false;
      res.end = ((...args: unknown[]) => {
        if (flushed) {
          return origEnd(...args);
        }
        flushed = true;
        void flushStoreToCloudIfDirty().finally(() => {
          origEnd(...args);
        });
        return res;
      }) as typeof res.end;
    }

    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      res.once('finish', done);
      res.once('close', done);

      apiApp(req as Parameters<typeof apiApp>[0], res as Parameters<typeof apiApp>[1], (err?: unknown) => {
        if (!res.headersSent) {
          if (err) {
            console.error('[Vercel API Handler] Unhandled error:', err);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                error:
                  err instanceof Error && err.message
                    ? err.message
                    : 'Terjadi kesalahan internal pada serverless API.',
              })
            );
          } else {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'Endpoint API tidak ditemukan.' }));
          }
        }
        done();
      });
    });
  } catch (err) {
    console.error('[Vercel API Handler] Fatal error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error:
            err instanceof Error && err.message
              ? err.message
              : 'Server API gagal memproses permintaan.',
        })
      );
    }
  }
}
