// Shapes shared by the AI endpoints (server/ai.ts) and the app (PLAN 12).

/** Feedback on one sentence you wrote. */
export interface Feedback {
  verdict: 'good' | 'nearly' | 'wrong';
  meaning: { ok: boolean; note: string };
  grammar: { ok: boolean; note: string };
  natural: { ok: boolean; note: string };
  /** One practical sentence to reuse next time. */
  tip: string;
  /** Your sentence lightly corrected. */
  improved: string;
}

/** What GET /api/ai/status returns. */
export interface AiUsage {
  /** Whether the server has an API key. */
  enabled: boolean;
  model: string;
  /** Dollars spent this calendar month (UTC), for everyone together. */
  spent: number;
  cap: number;
  callsToday: number;
  dailyLimit: number;
}
