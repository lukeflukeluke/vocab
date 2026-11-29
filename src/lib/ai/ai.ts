import { timeTravelDays } from '../clock';
import type { Entry } from '../content/types';
import type { State } from '../state/state';
import { vocab } from '../state/store.svelte';
import { syncer } from '../sync/sync.svelte';
import { enrichedEntry } from './enrich';
import type { AiUsage, Feedback } from './types';

// The app's side of the optional AI help (PLAN 12, ROADMAP S11). It talks to
// /api/ai/* (server/ai.ts) with the sync key, so it needs sync turned on, and the owner
// switches it on in Settings. Everything still works without it.

export type AiAnswer<T> = { ok: true; result: T } | { ok: false; message: string };

const MESSAGES: Record<string, string> = {
  off: "AI isn't set up on the server yet (docs/SETUP-AI.md).",
  'no-key': 'Turn on sync first: AI help uses your sync key.',
  'no-server': "The sync server isn't set up yet.",
  'daily-limit': "That's today's AI limit. It resets tomorrow.",
  'monthly-cap': "This month's AI budget is used up. It resets on the 1st.",
  refused: "The AI wouldn't answer this one.",
};
const FALLBACK = "The AI couldn't answer just now. Try again later.";

/** Whether AI help is switched on and can work on this device. */
export function aiOn(state: State): boolean {
  return state.settings.ai === true && Boolean(syncer.key) && timeTravelDays() === null;
}

async function call<T>(action: string, body?: unknown): Promise<AiAnswer<T>> {
  const key = syncer.key;
  if (!key) return { ok: false, message: MESSAGES['no-key']! };
  let res: Response;
  try {
    res = await fetch(`/api/ai/${action}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch {
    return { ok: false, message: "You're offline, so AI help isn't available." };
  }
  let data: { result?: T; error?: string } & Partial<AiUsage>;
  try {
    data = await res.json();
  } catch {
    return { ok: false, message: FALLBACK };
  }
  if (!res.ok) return { ok: false, message: MESSAGES[data.error ?? ''] ?? FALLBACK };
  return { ok: true, result: (action === 'status' ? data : data.result) as T };
}

export const aiStatus = () => call<AiUsage>('status');

export interface SentenceToGrade {
  headword: string;
  pos: string;
  definition: string;
  exercise: 'U1' | 'U3';
  prompt: string;
  casual?: string;
  text: string;
}

export const askFeedback = (sentence: SentenceToGrade) => call<Feedback>('grade', sentence);

/**
 * Asks the AI to write a full entry for a word you made an entry for, and saves it if it
 * passes the checks. Returns an error message, or null when it worked.
 */
export async function enrich(entry: Entry, sentence?: string): Promise<string | null> {
  // The server only spends for an account that has synced, and this may be its first event.
  await syncer.syncNow();
  const answer = await call<unknown>('entry', {
    headword: entry.headword,
    pos: entry.pos,
    definition: entry.definition,
    ...(sentence && { sentence }),
  });
  if (!answer.ok) return answer.message;
  const better = enrichedEntry(entry, answer.result);
  if (!better) return FALLBACK;
  await vocab.record({ type: 'entry_enriched', entry: better });
  void syncer.syncNow();
  return null;
}
