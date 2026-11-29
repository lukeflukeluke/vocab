<script lang="ts">
  import { getBank } from '../content/wordBank';
  import { yourBank } from '../content/yourBank';
  import {
    countMarks,
    formIndex,
    markText,
    readingTitle,
    sentenceAt,
    type Token,
  } from '../reading/reading';
  import { vocab } from '../state/store.svelte';
  import { syncer } from '../sync/sync.svelte';

  // The reader (PLAN 9): the text with the words you are learning highlighted (tap: "seen
  // in the wild") and the bank's words you have not met marked (tap: add it to your Inbox
  // with its sentence). Any other word can be added too.

  interface Props {
    id: string;
    onclose: () => void;
  }

  let { id, onclose }: Props = $props();

  const reading = $derived(vocab.state.readings[id]);
  const bank = $derived(yourBank(getBank(), vocab.state));
  const index = $derived(formIndex(bank));
  const tokens = $derived(reading ? markText(reading.text, index, vocab.state) : []);
  const counts = $derived(countMarks(tokens));

  let picked = $state<Token | null>(null);
  /** Words handled in this visit: entry ids seen, words added. */
  let done = $state<Record<string, 'seen' | 'added'>>({});

  const entry = $derived(picked?.entryId ? bank.byId.get(picked.entryId) : undefined);
  const key = $derived(picked ? (picked.entryId ?? picked.text.toLowerCase()) : '');

  function pick(event: MouseEvent) {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!target) return;
    picked = tokens[Number(target.dataset.i)] ?? null;
  }

  async function seen() {
    if (!picked?.entryId || !reading) return;
    await vocab.record({
      type: 'seen_in_wild',
      entryId: picked.entryId,
      readingId: reading.id,
      sentence: sentenceAt(reading.text, picked.start),
    });
    done = { ...done, [key]: 'seen' };
    void syncer.syncNow();
  }

  async function capture() {
    if (!picked || !reading) return;
    await vocab.record({
      type: 'word_captured',
      word: picked.text,
      context: sentenceAt(reading.text, picked.start),
      source: 'reader',
      ...(reading.title && { title: reading.title }),
      ...(reading.url && { url: reading.url }),
    });
    done = { ...done, [key]: 'added' };
    void syncer.syncNow();
  }

  async function archive() {
    await vocab.record({ type: 'reading_archived', readingId: id });
    void syncer.syncNow();
    onclose();
  }

  const seenText = (n: number) => (n === 0 ? 'not yet' : n === 1 ? 'once' : `${n} times`);
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
</script>

<main class="reader" data-testid="reader">
  <div class="top">
    <button class="btn quiet back" onclick={onclose}>Back</button>
    <button class="btn quiet" data-testid="reading-archive" onclick={archive}>Done with this</button
    >
  </div>
  {#if reading}
    <header>
      <h1>{readingTitle(reading)}</h1>
      <p class="legend" data-testid="reading-counts">
        <span class="key learning">{plural(counts.learning, 'word')} you are learning</span>
        <span class="key new">{plural(counts.new, 'new word')} for you</span>
      </p>
      {#if reading.url}
        <a class="source" href={reading.url} target="_blank" rel="noreferrer">Open the original</a>
      {/if}
    </header>

    <!-- One listener for every word: a long text has thousands. -->
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
    <article class="text" onclick={pick}>
      {#each tokens as t, i (t.start)}{#if t.mark}<button
            class="w {t.mark}"
            class:done={done[t.entryId ?? '']}
            data-i={i}
            data-mark={t.mark}
            data-entry-id={t.entryId}>{t.text}</button
          >{:else if t.word}<span class="w plain" data-i={i}>{t.text}</span
          >{:else}{t.text}{/if}{/each}
    </article>
  {:else}
    <p class="muted">This reading is no longer here.</p>
  {/if}

  {#if picked}
    <div class="sheet" data-testid="word-sheet" role="dialog" aria-label={picked.text}>
      <div class="sheet-head">
        <h2>{entry?.headword ?? picked.text}</h2>
        <button class="btn quiet" aria-label="Close" onclick={() => (picked = null)}>✕</button>
      </div>
      {#if entry}<p class="def">{entry.definition}</p>{/if}
      {#if picked.mark === 'learning'}
        <p class="muted small">
          You are learning this word. Seen in the wild: {seenText(
            vocab.state.seen[entry?.id ?? ''] ?? 0,
          )}.
        </p>
        {#if done[key] === 'seen'}
          <p class="ok" role="status">Noted. Meeting it in real reading helps it stick.</p>
        {:else}
          <button class="btn gold wide" data-testid="seen-it" onclick={seen}
            >I spotted it here</button
          >
        {/if}
      {:else if done[key] === 'added'}
        <p class="ok" role="status">Added to your Inbox with this sentence.</p>
      {:else}
        <p class="muted small">
          {picked.mark === 'new'
            ? 'A word from the bank you have not met yet.'
            : 'Want to learn it? It goes to your Inbox with its sentence.'}
        </p>
        <button class="btn primary wide" data-testid="capture-it" onclick={capture}>
          Add to my Inbox
        </button>
      {/if}
    </div>
  {/if}
</main>

<style>
  .reader {
    display: grid;
    gap: 16px;
    max-width: 680px;
    margin: 0 auto;
    padding: 16px calc(env(safe-area-inset-right) + 16px) calc(env(safe-area-inset-bottom) + 220px)
      calc(env(safe-area-inset-left) + 16px);
  }

  .top {
    display: flex;
    justify-content: space-between;
  }

  .back {
    padding-left: 0;
  }

  header {
    display: grid;
    gap: 8px;
  }

  h1,
  h2,
  p {
    margin: 0;
  }

  h1 {
    font-size: 1.7rem;
    line-height: 1.2;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    font-size: 0.9rem;
  }

  .key::before {
    content: '';
    display: inline-block;
    width: 0.9em;
    height: 0.9em;
    margin-right: 6px;
    vertical-align: -0.1em;
    border-radius: 3px;
  }

  .key.learning::before {
    background: var(--accent-soft);
    box-shadow: inset 0 -2px 0 var(--accent);
  }

  .key.new::before {
    border-bottom: 2px dotted var(--accent);
    border-radius: 0;
  }

  .source {
    color: var(--accent-text);
    font-size: 0.9rem;
  }

  .text {
    font-family: var(--serif);
    font-size: 1.15rem;
    line-height: 1.7;
    white-space: pre-wrap;
    overflow-wrap: break-word;
  }

  .w {
    font: inherit;
    color: inherit;
  }

  .plain {
    cursor: pointer;
  }

  button.w {
    display: inline;
    padding: 0 1px;
    margin: 0;
    border: 0;
    border-radius: 4px;
    background: none;
    line-height: inherit;
    cursor: pointer;
  }

  .w.learning {
    background: var(--accent-soft);
    box-shadow: inset 0 -2px 0 var(--accent);
  }

  .w.new {
    text-decoration: underline dotted var(--accent);
    text-decoration-thickness: 2px;
    text-underline-offset: 3px;
  }

  .w.done {
    opacity: 0.7;
  }

  .sheet {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 20;
    display: grid;
    gap: 10px;
    max-width: 680px;
    margin: 0 auto;
    padding: 16px calc(env(safe-area-inset-right) + 16px) calc(env(safe-area-inset-bottom) + 16px)
      calc(env(safe-area-inset-left) + 16px);
    border-radius: 20px 20px 0 0;
    background: var(--surface);
    box-shadow: 0 -8px 30px rgb(0 0 0 / 0.18);
    animation: rise 0.2s ease-out;
  }

  .sheet-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .sheet h2 {
    font-family: var(--serif);
    font-size: 1.5rem;
  }

  .def {
    font-size: 1.02rem;
  }

  .muted {
    color: var(--muted);
  }

  .small {
    font-size: 0.9rem;
  }

  .ok {
    color: var(--good);
    font-weight: 600;
  }
</style>
