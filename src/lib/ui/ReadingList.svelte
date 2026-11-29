<script lang="ts">
  import { fitReading, readingTitle } from '../reading/reading';
  import { vocab } from '../state/store.svelte';
  import { syncer } from '../sync/sync.svelte';

  // The reading list (PLAN 9): paste an article, or send one from the iPhone with the
  // "Read in Wordhoard" Shortcut, then open it in the reader.

  interface Props {
    onopen: (id: string) => void;
    onclose: () => void;
  }

  let { onopen, onclose }: Props = $props();

  let title = $state('');
  let text = $state('');
  let saving = $state(false);
  let note = $state<string | null>(null);

  const readings = $derived(
    Object.values(vocab.state.readings)
      .filter((r) => !r.archived)
      .sort((a, b) => b.t - a.t),
  );

  async function add(event: SubmitEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    saving = true;
    const fitted = fitReading(text);
    const recorded = await vocab.record({
      type: 'reading_added',
      text: fitted.text,
      source: 'app',
      ...(title.trim() && { title: title.trim().slice(0, 300) }),
    });
    void syncer.syncNow();
    saving = false;
    title = '';
    text = '';
    note = fitted.cut ? 'That was very long, so only the first part was kept.' : null;
    onopen(recorded.id);
  }

  const date = (t: number) =>
    new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
</script>

<main class="list" data-testid="reading-list">
  <button class="btn quiet back" onclick={onclose}>Back</button>
  <header>
    <p class="eyebrow">Reading companion</p>
    <h1>Read with Wordhoard</h1>
    <p class="muted">
      Paste an article and the words you are learning light up, so you notice them in the wild.
      Words from the bank you have not met yet are marked too: tap one to add it with its sentence.
    </p>
  </header>

  <form class="card paste" onsubmit={add}>
    <label class="field">
      <span>Title (optional)</span>
      <input bind:value={title} data-testid="reading-title" autocomplete="off" />
    </label>
    <label class="field">
      <span>Text</span>
      <textarea
        bind:value={text}
        rows="6"
        data-testid="reading-text"
        placeholder="Paste an article, a chapter or a paper"></textarea>
    </label>
    <button class="btn primary wide" data-testid="reading-add" disabled={saving || !text.trim()}>
      Read it
    </button>
    {#if note}<p class="muted small" role="status">{note}</p>{/if}
  </form>

  {#if readings.length}
    <section class="readings" aria-labelledby="readings-heading">
      <h2 id="readings-heading">Your reading</h2>
      <ul>
        {#each readings as r (r.id)}
          <li>
            <button class="item" data-testid="reading-item" onclick={() => onopen(r.id)}>
              <strong>{readingTitle(r)}</strong>
              <span class="meta"
                >{r.source === 'shortcut' ? 'From iPhone' : 'Pasted'} · {date(r.t)}</span
              >
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {:else}
    <p class="muted small">
      On iPhone, the "Read in Wordhoard" Shortcut sends an article here from Safari's Share button
      (Settings, Capture words).
    </p>
  {/if}
</main>

<style>
  .list {
    display: grid;
    gap: 16px;
    max-width: 680px;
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

  h1,
  h2,
  p {
    margin: 0;
  }

  h1 {
    font-size: 1.9rem;
  }

  h2 {
    font-size: 1.2rem;
  }

  .muted {
    color: var(--muted);
  }

  .small {
    font-size: 0.9rem;
  }

  .paste {
    display: grid;
    gap: 12px;
    padding: 18px 20px;
    border-radius: var(--radius);
    background: var(--surface);
    border: 1px solid var(--border);
  }

  .field {
    display: grid;
    gap: 4px;
    font-weight: 600;
  }

  input,
  textarea {
    width: 100%;
    min-width: 0;
    padding: 10px 12px;
    border: 2px solid var(--border);
    border-radius: 12px;
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 1.05rem;
    font-weight: 400;
  }

  textarea {
    resize: vertical;
  }

  .readings {
    display: grid;
    gap: 10px;
  }

  ul {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .item {
    display: grid;
    gap: 2px;
    width: 100%;
    padding: 14px 16px;
    border: 1px solid var(--border);
    border-radius: 14px;
    background: var(--surface);
    box-shadow: var(--shadow);
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .item strong {
    font-family: var(--serif);
    font-size: 1.1rem;
  }

  .meta {
    color: var(--muted);
    font-size: 0.85rem;
  }
</style>
