import { expect, test, type Page } from '@playwright/test';
import { sqliteDb } from '../server/sqlite';
import { serve } from './server';

// S12: the reading companion (PLAN 9). Paste a text, see your words marked, log a word
// seen in the wild, and add a new one to the Inbox with its sentence.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vocab.onboarded', '1'));
});

/** Writes events straight into the app's database: "tenuous" met 10 days ago. */
async function seedLearning(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('start')).toBeVisible();
  const t = Date.now() - 10 * 86_400_000;
  const review = (n: number) => ({
    id: `r-${n}`,
    t: t + n,
    device: 'seed',
    v: 1,
    type: 'review',
    entryId: 'tenuous#adj',
    track: 'recognition',
    exercise: 'R1',
    correct: true,
    rating: 3,
    ms: 4000,
    hintsUsed: 0,
  });
  const events = [
    {
      id: 'r-0',
      t,
      device: 'seed',
      v: 1,
      type: 'word_added',
      entryId: 'tenuous#adj',
      source: 'bank',
    },
    review(1),
    review(2),
    review(3),
  ];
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

const article =
  'The link between the two results was tenuous at best.\n\nOne critic gave a laconic reply: no comment. Others were less brief.';

test('read a text: your words light up, and new ones go to the Inbox', async ({ page }) => {
  await seedLearning(page);
  await page.getByTestId('tab-inbox').click();
  await page.getByTestId('open-reading').click();
  await page.getByTestId('reading-title').fill('Results');
  await page.getByTestId('reading-text').fill(article);
  await page.getByTestId('reading-add').click();

  const reader = page.getByTestId('reader');
  await expect(reader.getByRole('heading', { name: 'Results' })).toBeVisible();
  await expect(page.getByTestId('reading-counts')).toContainText('1 word you are learning');
  const tenuous = reader.locator('[data-entry-id="tenuous#adj"]');
  await expect(tenuous).toHaveAttribute('data-mark', 'learning');
  await expect(reader.locator('[data-entry-id="laconic#adj"]')).toHaveAttribute('data-mark', 'new');

  // A word you are learning: seen in the wild.
  await tenuous.click();
  const sheet = page.getByTestId('word-sheet');
  await expect(sheet).toContainText('Seen in the wild: not yet');
  await page.getByTestId('seen-it').click();
  await expect(sheet).toContainText('Noted');
  await expect(sheet).toContainText('Seen in the wild: once');

  // A new word: into the Inbox with its sentence.
  await reader.locator('[data-entry-id="laconic#adj"]').click();
  await page.getByTestId('capture-it').click();
  await expect(sheet).toContainText('Added to your Inbox');
  // Any other word can be added too.
  await reader.getByText('brief', { exact: true }).click();
  await expect(sheet).toContainText('Want to learn it?');

  await reader.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByTestId('reading-item')).toHaveCount(1);
  await page.getByTestId('reading-list').getByRole('button', { name: 'Back' }).click();
  const item = page.getByTestId('inbox-item');
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('laconic');
  await expect(item).toContainText('One critic gave a laconic reply: no comment.');
  await expect(item).toContainText('From your reading · Results');

  // Done with it: it leaves the list.
  await page.getByTestId('open-reading').click();
  await page.getByTestId('reading-item').click();
  await page.getByTestId('reading-archive').click();
  await expect(page.getByTestId('reading-item')).toHaveCount(0);
});

test('the iPhone Shortcut sends an article to the reading list', async ({ page, context }) => {
  await serve(context, sqliteDb());
  await page.goto('/');
  await page.getByTestId('tab-settings').click();
  await page.getByTestId('make-key').click();
  await page.getByTestId('use-new-key').click();
  await expect(page.getByTestId('sync-status')).toContainText('Synced');
  const auth = (await page.getByTestId('capture-auth').textContent())!.trim();

  const reply = await page.evaluate(
    async ([auth, text]) => {
      const res = await fetch('/api/read', {
        method: 'POST',
        headers: { Authorization: auth!, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, title: 'Shared from Safari' }),
      });
      return res.text();
    },
    [auth, article],
  );
  expect(reply).toContain('reading list');
  await page.getByTestId('sync-now').click();
  await expect(page.getByTestId('sync-status')).toContainText('Synced');
  await page.getByTestId('tab-inbox').click();
  await expect(page.getByTestId('open-reading')).toContainText('Your reading (1)');
  await page.getByTestId('open-reading').click();
  await expect(page.getByTestId('reading-item')).toContainText('Shared from Safari');
  await expect(page.getByTestId('reading-item')).toContainText('From iPhone');
});
