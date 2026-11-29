import { describe, expect, it } from 'vitest';
import { newSyncKey } from '../src/lib/sync/key';
import {
  anthropicAsk,
  costMicros,
  handleAi,
  plain,
  type Ask,
  type AskRequest,
  type AiEnv,
} from './ai';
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

describe('anthropicAsk', () => {
  const request: AskRequest = {
    model: 'claude-opus-5-5',
    system: 'sys',
    user: 'hello',
    schema: { type: 'object' },
    maxTokens: 100,
    effort: 'low',
  };
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  it('sends a Messages request with structured output and reads the JSON answer', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return calls.length === 1
        ? reply({ type: 'error' }, 529)
        : reply({
            model: 'claude-opus-5-5',
            stop_reason: 'end_turn',
            content: [
              { type: 'thinking', thinking: '' },
              { type: 'text', text: '{"a":1}' },
            ],
            usage: { input_tokens: 12, output_tokens: 34 },
          });
    }) as unknown as typeof fetch;
    const result = await anthropicAsk('sk-test', fetcher)(request);
    expect(result).toEqual({
      ok: true,
      json: { a: 1 },
      model: 'claude-opus-5-5',
      inputTokens: 12,
      outputTokens: 34,
    });
    // An overloaded answer is retried once.
    expect(calls).toHaveLength(2);
    const headers = calls[1]!.init.headers as Record<string, string>;
    expect(headers['x-api-key']).toBe('sk-test');
    expect(headers['anthropic-version']).toBe('2026-10-21');
    const body = JSON.parse(String(calls[1]!.init.body));
    expect(body.output_config).toEqual({
      effort: 'low',
      format: { type: 'json_schema', schema: { type: 'object' } },
    });
    expect(body.fallbacks).toBe('default');
  });

  it('reports refusals and errors', async () => {
    const refusal = (async () =>
      reply({
        model: 'm',
        stop_reason: 'refusal',
        content: [],
        usage: { input_tokens: 5, output_tokens: 0 },
      })) as unknown as typeof fetch;
    expect(await anthropicAsk('k', refusal)(request)).toMatchObject({
      ok: false,
      reason: 'refused',
    });
    const bad = (async () => reply({ error: 'bad' }, 400)) as unknown as typeof fetch;
    expect(await anthropicAsk('k', bad)(request)).toMatchObject({ ok: false, reason: 'failed' });
  });
});
