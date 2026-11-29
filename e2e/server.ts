import type { BrowserContext } from '@playwright/test';
import { handleAi, type Ask } from '../server/ai';
import { handleCapture, handleRead } from '../server/capture';
import { handlePush, handleTick, type Fetcher } from '../server/reminders';
import { handleHealth, handleSync, type SyncDb } from '../server/sync';

// The sync server inside the test: requests to /api/* are answered by the real server code
// (server/*.ts) on an in-memory SQLite database standing in for Cloudflare D1. Pushes go
// to `push` instead of a real push service, and AI calls to `ai` (no AI when it is unset).

export async function serve(
  context: BrowserContext,
  db: SyncDb | undefined,
  push?: Fetcher,
  ai?: Ask,
) {
  await context.route('**/api/**', async (route) => {
    const req = route.request();
    const request = new Request(req.url(), {
      method: req.method(),
      headers: await req.allHeaders(),
      ...(req.postData() !== null && { body: req.postData()! }),
    });
    const path = new URL(req.url()).pathname;
    const now = Date.now();
    const env = { DB: db };
    const aiEnv = { DB: db, ...(ai && { ANTHROPIC_API_KEY: 'test' }) };
    const res =
      path === '/api/health'
        ? await handleHealth(db)
        : path === '/api/capture'
          ? await handleCapture(request, db, now)
          : path === '/api/read'
            ? await handleRead(request, db, now)
            : path === '/api/tick'
              ? await handleTick(request, env, now, push)
              : path.startsWith('/api/ai/')
                ? await handleAi(path.slice('/api/ai/'.length), request, aiEnv, now, ai)
                : path.startsWith('/api/push/')
                  ? await handlePush(path.slice('/api/push/'.length), request, env, now, push)
                  : await handleSync(request, db, now);
    await route.fulfill({
      status: res.status,
      headers: { 'content-type': res.headers.get('content-type') ?? 'application/json' },
      body: await res.text(),
    });
  });
}
