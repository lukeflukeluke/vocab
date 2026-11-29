// Cloudflare Pages Function: /api/ai/status, grade and entry (optional AI help, ROADMAP
// S11). The logic lives in server/ai.ts. The API key is the secret ANTHROPIC_API_KEY,
// set in the Pages project settings (docs/SETUP-AI.md).
import { handleAi, type AiEnv } from '../../../server/ai';

interface Context {
  request: Request;
  env: AiEnv;
  params: { action?: string | string[] };
}

export const onRequest = (context: Context) =>
  handleAi(String(context.params.action ?? ''), context.request, context.env, Date.now());
