import { expect, test } from '@playwright/test';

// S13: roots and affixes. Explore them, and practise: what does it mean, then (for roots
// met twice) decode a word from its parts.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vocab.onboarded', '1'));
});

test('explore roots and learn four new ones', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('tab-progress').click();
  await page.getByTestId('open-roots').click();

  const explorer = page.getByTestId('roots-explorer');
  await expect(page.getByTestId('root-row').first()).toBeVisible();
  await page.getByTestId('roots-search').fill('look');
  const spec = explorer.locator('[data-root-id="spec"]');
  await spec.click();
  await expect(page.getByTestId('root-detail')).toContainText('Decode:');

  await page.getByTestId('practise-roots').click();
  for (let i = 0; i < 4; i++) {
    const step = page.getByTestId('root-step');
    await expect(step).toHaveAttribute('data-kind', 'meaning');
    const id = await step.getAttribute('data-root-id');
    await step.locator(`[data-option-id="${id}"]`).click();
    await expect(step).toContainText('Right.');
    await page.getByTestId('continue').click();
  }
  await expect(page.getByTestId('roots-done')).toContainText('4 of 4 right');
  await page.getByTestId('roots-done').getByRole('button', { name: 'Back' }).click();
  await expect(explorer).toContainText('4 met');
});
