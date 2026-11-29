import { expect, test, type Page } from '@playwright/test';
import type { Ask } from '../server/ai';
import { sqliteDb } from '../server/sqlite';
import { serve } from './server';
import { answerRight, stepInfo } from './steps';

// S11: optional AI help (PLAN 12), through the real server code with a fake model in place
// of the Anthropic API: feedback on a sentence you write, and a full entry for a captured
// word the bank does not have.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vocab.onboarded', '1'));
});

const fakeModel: Ask = async (request) => {
  const output = request.user.includes('<sentence>The bridge')
    ? {
        verdict: 'good',
        meaning: { ok: true, note: 'Right sense: weak, easily broken.' },
        grammar: { ok: true, note: 'Correct.' },
        natural: { ok: true, note: '"A tenuous link" is a natural partner.' },
        tip: 'Tenuous suits links, claims and connections.',
        improved: 'The bridge between the two theories is tenuous at best.',
      }
    : {
        sense: 'a confused mixture',
        definition: 'A confused jumble or medley of things.',
        register: 'formal',
        nuance: 'Literary and a little playful.',
        everyday: 'jumble',
        forms: ['gallimaufries'],
        examples: [
          {
            text: 'The essay was a gallimaufry of quotations.',
            form: 'gallimaufry',
            setting: 'academic',
          },
          {
            text: 'Her shop sold a gallimaufry of odd things.',
            form: 'gallimaufry',
            setting: 'fiction',
          },
          { text: 'The report is a gallimaufry of ideas.', form: 'gallimaufry', setting: 'news' },
        ],
        cloze: [{ text: 'The plan was a ___ of half-ideas.', answer: 'gallimaufry' }],
        misuse: [],
        partners: ['a gallimaufry of'],
        phrases: [],
        family: [],
        synonyms: [{ word: 'medley', vs: 'Medley is neutral; gallimaufry suggests confusion.' }],
        antonyms: [],
        confusables: [],
      };
  return { ok: true, json: output, model: request.model, inputTokens: 400, outputTokens: 300 };
};

async function turnOn(page: Page) {
  await page.getByTestId('tab-settings').click();
  await page.getByTestId('make-key').click();
  await page.getByTestId('use-new-key').click();
  await expect(page.getByTestId('sync-status')).toContainText('Synced');
  await page.getByTestId('ai-toggle').check();
  await expect(page.getByTestId('ai-status')).toContainText('$0.00 of $3.00 used this month');
}

/** A word met 30 days ago whose production track is now well remembered. */
function wellKnown(entryId: string) {
  const day = 86_400_000;
  const now = Date.now();
  let n = 0;
  const event = (t: number, body: Record<string, unknown>) => ({
    id: `ai-${String(++n).padStart(4, '0')}`,
    t,
    device: 'seed',
    v: 1,
    ...body,
  });
  const review = (t: number, track = 'recognition') =>
    event(t, {
      type: 'review',
      entryId,
      track,
      exercise: track === 'production' ? 'P1' : 'R1',
      correct: true,
      rating: 3,
      ms: 4000,
      hintsUsed: 0,
    });
  const t0 = now - 30 * day;
  return [
    event(t0, { type: 'word_added', entryId, source: 'bank' }),
    review(t0 + 100),
    review(t0 + 200),
    review(t0 + 300),
    review(now - 27 * day),
    review(now - 25 * day, 'production'),
    review(now - 18 * day, 'production'),
  ];
}

async function seed(page: Page, events: Record<string, unknown>[]) {
  await page.goto('/');
  await expect(page.getByTestId('start')).toBeVisible();
  await page.evaluate(async (rows) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('vocab');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction('events', 'readwrite');
    for (const row of rows) tx.objectStore('events').add(row);
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
  }, events);
  await page.reload();
}

test('AI feedback on a sentence you write', async ({ page, context }) => {
  await serve(context, sqliteDb(), undefined, fakeModel);
  await seed(page, wellKnown('tenuous#adj'));
  await turnOn(page);
  await page.getByTestId('tab-today').click();
  await page.getByTestId('start').click();

  for (let i = 0; i < 80; i++) {
    const step = await stepInfo(page);
    if (step.kind === 'U1' || step.kind === 'U3') break;
    await answerRight(page, step);
  }
  await page.getByTestId('sentence').fill('The bridge between the two theories is tenuous.');
  await page.getByTestId('check-sentence').click();
  await page.getByTestId('ask-ai').click();
  const feedback = page.getByTestId('ai-feedback');
  await expect(feedback).toHaveAttribute('data-verdict', 'good');
  await expect(feedback).toContainText('Tenuous suits links');
  await expect(feedback).toContainText('tenuous at best');
  // A "good" verdict ticks the self-check list.
  await page.getByTestId('accept-sentence').click();
  await page.getByTestId('continue').click();
  for (let i = 0; i < 80 && !(await page.getByTestId('summary').isVisible()); i++) {
    await answerRight(page, await stepInfo(page));
  }
  await page.getByTestId('done').click();

  await page.getByTestId('tab-progress').click();
  await page.getByTestId('open-journal').click();
  await expect(page.getByTestId('journal-tip')).toContainText('Tenuous suits links');
  await page.getByTestId('journal').getByRole('button', { name: 'Back' }).click();

  await page.getByTestId('tab-settings').click();
  await expect(page.getByTestId('ai-status')).toContainText('1 of 40 today');
});

test('AI writes the entry for a captured word the bank does not have', async ({
  page,
  context,
}) => {
  await serve(context, sqliteDb(), undefined, fakeModel);
  await page.goto('/');
  await turnOn(page);
  await page.getByTestId('tab-inbox').click();
  await page.getByTestId('inbox-word').fill('gallimaufry');
  await page.getByTestId('inbox-context').fill('The menu was a gallimaufry of styles.');
  await page.getByTestId('inbox-add').click();
  await page.getByTestId('own-meaning').fill('a confused jumble');
  await page.getByTestId('sort-learn').click();

  await page.getByTestId('tab-today').click();
  await page.getByTestId('start').click();
  // The guess uses your own sentence; the page then shows the AI's entry.
  await expect(page.getByTestId('step')).toContainText('The menu was a gallimaufry of styles.');
  await page
    .locator('[data-option-id="my:gallimaufry#n"]')
    .or(page.getByText('No idea'))
    .first()
    .click();
  await page.getByTestId('continue').click();
  const wordPage = page.getByTestId('word-page');
  await expect(wordPage).toContainText('A confused jumble or medley of things.');
  await expect(page.getByTestId('ai-fill')).toHaveCount(0);
});
