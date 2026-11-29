// Cloudflare Pages Function: POST /api/read, the iOS Shortcut "Read in Wordhoard"
// (docs/SETUP-CAPTURE.md). The logic lives in server/capture.ts.
import { handleRead } from '../../server/capture';
import type { SyncDb } from '../../server/sync';

interface Context {
  request: Request;
  env: { DB?: SyncDb };
}

export const onRequestPost = (context: Context) =>
  handleRead(context.request, context.env.DB, Date.now());
