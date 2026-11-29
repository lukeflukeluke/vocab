import { readdirSync, readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

// Answering session steps in e2e tests. The step container says which word and sentence
// it shows (data-entry-id, data-prompt-id), so the right answer can be looked up in the
// word-bank entries.

interface BankEntry {
  id: string;
  headword: string;
  cloze: { text: string; answer: string }[];
}
const entriesDir = new URL('../content/entries/', import.meta.url);
export const entries = new Map(
  readdirSync(entriesDir)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => JSON.parse(readFileSync(new URL(f, entriesDir), 'utf8')) as BankEntry[])
    .map((e) => [e.id, e]),
);

export interface StepInfo {
  kind: string;
  role: string;
  entryId: string;
  promptId: string;
}

export async function stepInfo(page: Page): Promise<StepInfo> {
  const step = page.getByTestId('step');
  await expect(step).toBeVisible();
  const [kind, role, entryId, promptId] = await Promise.all(
    ['data-kind', 'data-role', 'data-entry-id', 'data-prompt-id'].map(
      async (name) => (await step.getAttribute(name)) ?? '',
    ),
  );
  return { kind: kind!, role: role!, entryId: entryId!, promptId: promptId! };
}

export function answerFor(step: StepInfo): string {
  const entry = entries.get(step.entryId)!;
  return entry.cloze[Number(step.promptId.slice(2))]!.answer;
}

/** Answers the current step correctly by tapping. */
export async function answerRight(page: Page, step: StepInfo) {
  if (step.kind === 'U1' || step.kind === 'U3') {
    await page.getByTestId('skip-writing').click();
  } else if (step.kind === 'page' || step.kind === 'leech') {
    await page.getByTestId('continue').click();
  } else if (step.kind === 'P2') {
    await page.locator('[data-answer]').fill(entries.get(step.entryId)!.headword);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByTestId('continue').click();
  } else if (step.kind === 'P4') {
    const items = page.locator('[data-item]');
    for (let i = 0; i < (await items.count()); i++) {
      const item = items.nth(i);
      const id = await item.getAttribute('data-answer-id');
      await item.locator(`[data-option-id="${id}"]`).click();
    }
    await page.getByTestId('check').click();
    await page.getByTestId('continue').click();
  } else if (step.kind === 'P1') {
    await page.locator('[data-answer]').fill(answerFor(step));
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByTestId('continue').click();
  } else if (step.kind === 'R3') {
    await page.getByTestId('reveal').click();
    await page.locator('[data-grade="got"]').click();
  } else {
    await page.locator(`[data-option-id="${step.entryId}"]`).click();
    await page.getByTestId('continue').click();
  }
}

/** Steps through until the summary, answering everything right. Returns the steps seen. */
export async function finish(page: Page): Promise<StepInfo[]> {
  const seen: StepInfo[] = [];
  for (let i = 0; i < 80; i++) {
    if (await page.getByTestId('summary').isVisible()) return seen;
    const step = await stepInfo(page);
    seen.push(step);
    await answerRight(page, step);
  }
  throw new Error('The session did not end');
}
