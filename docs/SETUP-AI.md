# Setting up AI help (about 10 minutes)

AI help is optional. With it, you can:
- **Ask AI for feedback** on a sentence you wrote. You get a mark for meaning, grammar and how
  natural it sounds, a tip, and a better version.
- **Get a full entry** for a captured word the bank does not have: examples, blanks, a "vs" box.

Without it, the app keeps working exactly as before.

The API key lives only on the server, as a Cloudflare secret. It is never in the app's
code. The server stops at a monthly budget ($3 unless you change it) and at 40 calls a
day.

## 1. Make an Anthropic API key

This is separate from a Claude subscription. API use is paid per use from prepaid
credit.

1. Go to **console.anthropic.com** and sign up or sign in.
2. **Billing**: add a small prepaid credit (the minimum is fine, $5 lasts months). Turn
   off auto-reload if you want a hard stop.
3. **API keys**: **Create key**, name it `wordhoard`, and copy it. It starts with
   `sk-ant-`. You only see it once.

## 2. Give it to Cloudflare

1. Cloudflare dashboard: **Workers & Pages**, then the project **vocab-build**, then
   **Settings**, then **Variables and Secrets**.
2. **Add**. Type: **Secret**. Name: `ANTHROPIC_API_KEY`. Value: the key. Environment:
   **Production** (add it to Preview too if you want AI on preview links).
3. Optional, as plain **Text** variables:
   - `AI_MONTHLY_CAP_USD`: the monthly budget in dollars (default `3`).
   - `AI_DAILY_LIMIT`: calls per day (default `40`).
   - `AI_MODEL`: which Claude model (default `claude-opus-5-5`, the best). For lower
     cost use `claude-sonnet-5-5` (about half) or `claude-haiku-5-5` (much cheaper,
     simpler feedback).
4. Secrets apply from the next deployment. Go to **Deployments**, open the latest
   production one, and choose **Retry deployment** (or merge any change).

## 3. Switch it on in the app

Settings, **AI help**, tick **Use AI help**. Sync must be on, because AI help goes
through the sync server with your sync key. The card shows what has been spent this
month and how many calls are left today.

## What it costs

These are rough figures with the default model (Opus 5.5, $4 / $20 per million tokens):
- Feedback on a sentence: about 1-2 cents.
- An entry for a captured word: about 5 cents.

At 5 sentences a day, that is about $2-3 a month, so the $3 cap may stop it near the
end of a busy month. Raise the cap or pick Sonnet if that happens. The Settings card
shows the real spend.

## If something goes wrong

- **"AI isn't set up on the server yet"**: the secret is missing, or there has been no
  deployment since you added it.
- **"That's today's AI limit" / "This month's AI budget is used up"**: the limits above.
  They reset at midnight UTC and on the 1st of the month.
- **"The AI couldn't answer just now"**: check the key and the credit balance in the
  Anthropic console. The Cloudflare logs (Functions, Real-time logs) show the error.
