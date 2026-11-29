import { describe, expect, it } from 'vitest';
import { newSyncKey } from '../src/lib/sync/key';
import { costMicros, handleAi, plain, type Ask, type AskRequest, type AiEnv } from './ai';
import { sqliteDb } from './sqlite';
import { accountOf, sync, type SyncDb } from './sync';

const key = newSyncKey();
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 10, 20, 12);

/** A database where `key`'s account has synced one event. */
async function setUp(): Promise<SyncDb> {
  const db = sqliteDb();
  const event = { id: 'e1', t: 1, device: 'd', v: 1 as const, type: 'settings_changed', patch: {} };
  await sync(db, await accountOf(key), { cursor: 0, events: [event] }, 1);
  return db;
}

function req(action: string, body?: unknown, auth = `Bearer ${key}`) {
  return new Request(`https://x/api/ai/${action}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: auth, 'Content-Type': 'application/json' },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

const FEEDBACK = {
  verdict: 'nearly',
  meaning: { ok: true, note: 'Right sense.' },
  grammar: { ok: false, note: 'Say "posited that" — not "posited to".' },
  natural: { ok: true, note: 'Fine.' },
  tip: 'Posit takes a that-clause.',
  improved: 'She posited that the effect was real.',
};

function fakeAsk(output: unknown = FEEDBACK, seen: AskRequest[] = []): Ask {
  return async (request) => {
    seen.push(request);
    return { ok: true, json: output, model: request.model, inputTokens: 500, outputTokens: 400 };
  };
}

const sentence = {
  headword: 'posit',
  pos: 'v',
  definition: 'Put forward as a basis for argument.',
  exercise: 'U1',
  prompt: 'Use posit in a sentence you could put in a history essay.',
  text: 'She posited to the effect was real.',
};

describe('/api/ai', () => {
  it('grades a sentence and counts what it cost', async () => {
    const db = await setUp();
    const env: AiEnv = { DB: db, ANTHROPIC_API_KEY: 'k' };
    const seen: AskRequest[] = [];
    const res = await handleAi('grade', req('grade', sentence), env, NOW, fakeAsk(FEEDBACK, seen));
    expect(res.status).toBe(200);
    const { result } = (await res.json()) as { result: typeof FEEDBACK };
    expect(result.verdict).toBe('nearly');
    // Long dashes come out plain.
    expect(result.grammar.note).toBe('Say "posited that", not "posited to".');
    expect(seen[0]!.model).toBe('claude-opus-5-5');
    expect(seen[0]!.user).toContain('<sentence>She posited to the effect was real.</sentence>');
    expect(seen[0]!.user).toContain('history essay');

    const status = await (await handleAi('status', req('status'), env, NOW)).json();
    expect(status).toMatchObject({ enabled: true, callsToday: 1, cap: 3, dailyLimit: 40 });
    expect((status as { spent: number }).spent).toBeCloseTo((500 * 4 + 400 * 20) / 1e6);
  });

  it('needs a key that has synced, and says when AI is off', async () => {
    const db = await setUp();
    expect((await handleAi('status', req('status'), { DB: db }, NOW)).status).toBe(200);
    const stranger = `Bearer ${newSyncKey()}`;
    const env: AiEnv = { DB: db, ANTHROPIC_API_KEY: 'k' };
    // A made-up key can read the status but not spend.
    expect((await handleAi('status', req('status', undefined, stranger), env, NOW)).status).toBe(
      200,
    );
    expect(
      (await handleAi('grade', req('grade', sentence, stranger), env, NOW, fakeAsk())).status,
    ).toBe(401);
    expect(
      (await handleAi('status', req('status', undefined, 'Bearer nope'), env, NOW)).status,
    ).toBe(401);
    const off = await handleAi('grade', req('grade', sentence), { DB: db }, NOW, fakeAsk());
    expect(off.status).toBe(503);
    expect(await off.json()).toEqual({ error: 'off' });
    const empty = await handleAi(
      'grade',
      req('grade', { text: '' }),
      { DB: db, ANTHROPIC_API_KEY: 'k' },
      NOW,
    );
    expect(empty.status).toBe(400);
  });

  it('stops at the daily limit, and starts again the next day', async () => {
    const db = await setUp();
    const env: AiEnv = { DB: db, ANTHROPIC_API_KEY: 'k', AI_DAILY_LIMIT: '2' };
    for (let i = 0; i < 2; i++) {
      expect((await handleAi('grade', req('grade', sentence), env, NOW, fakeAsk())).status).toBe(
        200,
      );
    }
    const third = await handleAi('grade', req('grade', sentence), env, NOW, fakeAsk());
    expect(third.status).toBe(429);
    expect(await third.json()).toMatchObject({ error: 'daily-limit' });
    expect(
      (await handleAi('grade', req('grade', sentence), env, NOW + DAY, fakeAsk())).status,
    ).toBe(200);
  });

  it('never lets a call take the month over the cap', async () => {
    const db = await setUp();
    // Each fake call costs $0.01; the worst case for a grade is about $0.07.
    const env: AiEnv = { DB: db, ANTHROPIC_API_KEY: 'k', AI_MONTHLY_CAP_USD: '0.08' };
    const ok = await handleAi('grade', req('grade', sentence), env, NOW, fakeAsk());
    expect(ok.status).toBe(200);
    const capped = await handleAi('grade', req('grade', sentence), env, NOW + DAY, fakeAsk());
    expect(capped.status).toBe(429);
    expect(await capped.json()).toMatchObject({ error: 'monthly-cap' });
    // A new month starts from nothing.
    const december = Date.UTC(2026, 11, 1, 12);
    expect((await handleAi('grade', req('grade', sentence), env, december, fakeAsk())).status).toBe(
      200,
    );
  });

  it('reports a refusal or a broken answer as an error, still counting the cost', async () => {
    const db = await setUp();
    const env: AiEnv = { DB: db, ANTHROPIC_API_KEY: 'k' };
    const refused: Ask = async () => ({
      ok: false,
      reason: 'refused',
      inputTokens: 100,
      outputTokens: 10,
    });
    const res = await handleAi('grade', req('grade', sentence), env, NOW, refused);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'refused' });
    const broken = await handleAi('grade', req('grade', sentence), env, NOW, fakeAsk({ x: 1 }));
    expect(broken.status).toBe(502);
    const status = (await (await handleAi('status', req('status'), env, NOW)).json()) as {
      callsToday: number;
    };
    expect(status.callsToday).toBe(2);
  });

  it('writes an entry for a captured word from your sentence', async () => {
    const db = await setUp();
    const seen: AskRequest[] = [];
    const entry = { definition: 'To suggest a theory.', examples: [] };
    const res = await handleAi(
      'entry',
      req('entry', {
        headword: 'posit',
        pos: 'v',
        definition: 'assume',
        sentence: 'They posit a link.',
      }),
      { DB: db, ANTHROPIC_API_KEY: 'k', AI_MODEL: 'claude-sonnet-5-5' },
      NOW,
      fakeAsk(entry, seen),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ result: entry });
    expect(seen[0]).toMatchObject({ model: 'claude-sonnet-5-5', effort: 'medium' });
    expect(seen[0]!.user).toContain('Meaning chosen: assume');
  });
});

describe('costs', () => {
  it('prices tokens at the dearer model, and unknown models high', () => {
    expect(costMicros(['claude-opus-5-5'], 1000, 1000)).toBe(24_000);
    expect(costMicros(['claude-haiku-5-5', 'claude-opus-5-5'], 1000, 0)).toBe(4000);
    expect(costMicros(['mystery'], 0, 1000)).toBe(50_000);
  });

  it('makes text plain', () => {
    expect(plain('A – b “c” it’s', 100)).toBe('A, b "c" it\'s');
  });
});
