<script lang="ts">
  import { now as clockNow } from '../clock';
  import { getBank } from '../content/wordBank';
  import { yourBank } from '../content/yourBank';
  import { journal, reviewRequest } from '../session/writing';
  import { feedbackKey } from '../state/state';
  import { vocab } from '../state/store.svelte';

  // The sentence journal (PLAN 9): every sentence you wrote and accepted, newest first,
  // searchable. "Copy for review" (PLAN 12) copies the last week's with a ready-made
  // request, to paste into a Claude chat for feedback.

  interface Props {
    onclose: () => void;
  }

  let { onclose }: Props = $props();

  const bank = $derived(yourBank(getBank(), vocab.state));
  const lines = $derived(journal(Object.values(vocab.state.words)));
  let query = $state('');
  let copied = $state<string | null>(null);

  const headword = (id: string) => bank.byId.get(id)?.headword ?? id.split('#')[0]!;
  const shown = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return lines;
    return lines.filter(
      (l) => l.text.toLowerCase().includes(q) || headword(l.entryId).toLowerCase().includes(q),
    );
  });
  const tipFor = (l: { entryId: string; text: string }) =>
    vocab.state.feedback[feedbackKey(l.entryId, l.text)]?.tip ?? '';
  const WEEK = 7 * 86_400_000;
  const thisWeek = $derived(lines.filter((l) => clockNow() - l.t < WEEK));

  async function copyForReview() {
    const pick = thisWeek.length ? thisWeek : lines.slice(0, 10);
    const text = reviewRequest(pick, headword);
    try {
      await navigator.clipboard.writeText(text);
      copied = `Copied ${pick.length} ${pick.length === 1 ? 'sentence' : 'sentences'}. Paste them into a Claude chat.`;
    } catch {
      copied = 'Could not copy. Select the sentences and copy them yourself.';
    }
  }

  const date = (t: number) =>
    new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
</script>

<main class="journal" data-testid="journal">
  <button class="btn quiet back" onclick={onclose}>Back</button>
  <header>
    <p class="eyebrow">Sentence journal</p>
    <h1>Your sentences</h1>
    <p class="muted">
      Every sentence you wrote and accepted. They come back as blanks to fill, because your own
      sentences are the easiest to remember.
    </p>
  </header>

  {#if lines.length}
    <div class="tools">
      <label class="sr-only" for="journal-search">Search your sentences</label>
      <input
        id="journal-search"
        type="search"
        bind:value={query}
        placeholder="Search words or sentences"
        data-testid="journal-search"
        autocomplete="off"
      />
      <button class="btn" data-testid="copy-review" onclick={copyForReview}>Copy for review</button>
    </div>
    {#if copied}<p class="muted small" role="status">{copied}</p>{/if}
    <ul class="lines">
      {#each shown as l (l.entryId + l.t)}
        <li data-testid="journal-line">
          <span class="head"
            ><strong>{headword(l.entryId)}</strong>
            <span class="meta"
              >{l.exercise === 'U3' ? 'made academic' : 'own sentence'} · {date(l.t)}</span
            ></span
          >
          <p>{l.text}</p>
          {#if tipFor(l)}
            <p class="tip" data-testid="journal-tip"><strong>AI tip:</strong> {tipFor(l)}</p>
          {/if}
        </li>
      {:else}
        <li class="none">No sentences match "{query}".</li>
      {/each}
    </ul>
  {:else}
    <p class="empty" data-testid="journal-empty">
      No sentences yet. Once a word is well remembered, a session asks you to write one with it.
    </p>
  {/if}
</main>

<style>
  .journal {
    display: grid;
    gap: 16px;
    max-width: 640px;
    margin: 0 auto;
    padding: 16px calc(env(safe-area-inset-right) + 16px) calc(env(safe-area-inset-bottom) + 24px)
      calc(env(safe-area-inset-left) + 16px);
  }

  .back {
    justify-self: start;
    padding-left: 0;
  }

  header {
    display: grid;
    gap: 6px;
  }

  h1 {
    margin: 0;
    font-size: 1.9rem;
  }

  p {
    margin: 0;
  }

  .muted {
    color: var(--muted);
  }

  .small {
    font-size: 0.9rem;
  }

  .tools {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
  }

  input {
    min-height: 48px;
    padding: 8px 12px;
    border: 2px solid var(--border);
    border-radius: 12px;
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 1.05rem;
    min-width: 0;
  }

  .lines {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .lines li {
    display: grid;
    gap: 4px;
    padding: 14px 16px;
    border-radius: 14px;
    background: var(--surface);
    border: 1px solid var(--border);
    box-shadow: var(--shadow);
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 10px;
  }

  .head strong {
    font-family: var(--serif);
    font-size: 1.1rem;
  }

  .meta {
    color: var(--muted);
    font-size: 0.8rem;
  }

  .lines p {
    font-family: var(--serif);
    font-size: 1.08rem;
  }

  .lines p.tip {
    font-family: inherit;
    font-size: 0.9rem;
    color: var(--muted);
  }

  .none,
  .empty {
    color: var(--muted);
  }
</style>
