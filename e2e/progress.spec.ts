import { expect, test, type Page } from '@playwright/test';

// S14: progress you can trust. The growth chart from monthly tests, the production gap,
// and the fortnightly time check-in (PLAN 6.7, 10).

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vocab.onboarded', '1'));
});

const DAY = 86_400_000;
let n = 0;
const event = (t: number, body: Record<string, unknown>) => ({
  id: `p-${String(++n).padStart(5, '0')}`,
  t,
  device: 'seed',
  v: 1,
  ...body,
});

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

const placement = (t: number, size: number) =>
  event(t, {
    type: 'placement_done',
    answers: [],
    result: { bands: [], size, low: size - 1500, high: size + 1500, falseAlarms: 0, frontier: [] },
  });

/** "tenuous": met 25 days ago and answered slowly 40 times a day for three weeks. */
function longSessions() {
  const now = Date.now();
  const start = now - 22 * DAY;
  const review = (t: number) =>
    event(t, {
      type: 'review',
      entryId: 'tenuous#adj',
      track: 'recognition',
      exercise: 'R1',
      correct: true,
      rating: 3,
      ms: 30_000,
      hintsUsed: 0,
    });
  const events = [
    event(start - 1000, { type: 'word_added', entryId: 'tenuous#adj', source: 'bank' }),
  ];
  for (let d = 0; d < 21; d++) {
    for (let i = 0; i < 40; i++) events.push(review(start + d * DAY + i * 40_000));
  }
  return events;
}

test('monthly tests chart your growth; the production gap shows', async ({ page }) => {
  const now = Date.now();
  await seed(page, [
    placement(now - 62 * DAY, 18_000),
    placement(now - 31 * DAY, 19_200),
    placement(now - 2 * DAY, 20_500),
    ...longSessions(),
  ]);
  await page.getByTestId('tab-progress').click();
  const chart = page.getByTestId('growth-chart');
  await expect(chart).toBeVisible();
  await expect(chart.locator('circle.dot')).toHaveCount(3);
  await chart.locator('circle.hit').nth(1).click();
  await expect(chart).toContainText('about 19,200 words');
  await expect(page.getByTestId('production-gap')).toContainText('1 word you recognise');
  await expect(page.getByTestId('production-gap')).toContainText('tenuous');
});

test('the two-week check-in suggests a better daily time', async ({ page }) => {
  await seed(page, longSessions());
  const card = page.getByTestId('time-check-in');
  await expect(card).toContainText('Your sessions are running long');
  await expect(card).toContainText('against your 15');
  await page.getByTestId('time-change').click();
  await expect(card).toHaveCount(0);
  await page.getByTestId('tab-settings').click();
  await expect(page.locator('[data-minutes="30"]').first()).toBeVisible();
  // The new time is chosen in Settings.
  await expect(page.locator('[aria-pressed="true"][data-minutes]').first()).not.toHaveAttribute(
    'data-minutes',
    '15',
  );
});

test('after 1,000 reviews the scheduler fits itself to you', async ({ page }) => {
  const start = Date.now() - 40 * DAY;
  const events: Record<string, unknown>[] = [];
  const words = ['laconic', 'salient', 'tenuous', 'cogent', 'tacit', 'posit', 'mitigate'];
  // 260 histories of 5 reviews, three days apart: about 1,000 scored reviews.
  for (let i = 0; i < 260; i++) {
    const entryId = `${words[i % words.length]}#${i}`;
    events.push(event(start + i, { type: 'word_added', entryId, source: 'bank' }));
    for (let r = 0; r < 5; r++) {
      events.push(
        event(start + i * 1000 + r * 3 * DAY, {
          type: 'review',
          entryId,
          track: 'recognition',
          exercise: 'R1',
          correct: (i + r) % 7 !== 0,
          rating: (i + r) % 7 !== 0 ? 3 : 1,
          ms: 3000,
          hintsUsed: 0,
        }),
      );
    }
  }
  await seed(page, events);
  await page.getByTestId('tab-progress').click();
  const card = page.getByTestId('memory-model');
  await page.getByTestId('tune-now').click();
  await expect(card).toContainText(/Fitted to your reviews|already suit you best/, {
    timeout: 30_000,
  });
  await expect(page.getByTestId('tune-now')).toBeEnabled();
});
