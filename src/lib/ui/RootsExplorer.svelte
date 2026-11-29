<script lang="ts">
  import { now as clockNow } from '../clock';
  import { getBank } from '../content/wordBank';
  import { yourBank } from '../content/yourBank';
  import { ROOTS } from '../roots/data';
  import { rootsDue, rootsIn, rootStatus } from '../roots/roots';
  import type { Root } from '../roots/types';
  import { vocab } from '../state/store.svelte';

  // The root explorer (ROADMAP S13): every root and affix with its meaning, your progress,
  // familiar words, a word to decode, and the bank's words that contain it.

  interface Props {
    onpractice: () => void;
    onclose: () => void;
  }

  let { onpractice, onclose }: Props = $props();

  let query = $state('');
  let openId = $state<string | null>(null);

  const bank = $derived(yourBank(getBank(), vocab.state));
  /** Bank headwords by root id, worked out once. */
  const inBank = $derived.by(() => {
    const map = new Map<string, { headword: string; id: string }[]>();
    for (const entry of bank.entries) {
      for (const r of rootsIn(entry.headword, ROOTS)) {
        const list = map.get(r.id) ?? [];
        list.push({ headword: entry.headword, id: entry.id });
        map.set(r.id, list);
      }
    }
    return map;
  });
  const due = $derived(rootsDue(vocab.state, clockNow()).length);
  const started = $derived(Object.keys(vocab.state.roots).length);
  const known = $derived(
    ROOTS.filter((r) => rootStatus(vocab.state.roots[r.id]) === 'known').length,
  );

  const matches = (r: Root, q: string) =>
    !q ||
    r.forms.some((f) => f.includes(q)) ||
    r.meaning.toLowerCase().includes(q) ||
    r.examples.some((e) => e.toLowerCase().includes(q));
  const shown = $derived(ROOTS.filter((r) => matches(r, query.trim().toLowerCase())));

  const GROUPS = [
    ['prefix', 'Prefixes'],
    ['root', 'Roots'],
    ['suffix', 'Suffixes'],
  ] as const;
  const label = (r: Root) =>
    r.kind === 'prefix' ? `${r.id}-` : r.kind === 'suffix' ? `-${r.id}` : r.id;
</script>

<main class="explorer" data-testid="roots-explorer">
  <button class="btn quiet back" onclick={onclose}>Back</button>
  <header>
    <p class="eyebrow">Roots</p>
    <h1>Word parts</h1>
    <p class="muted">
      {ROOTS.length} roots and affixes. Learn them and you can work out words you have never seen.
      {started} met, {known} known.
    </p>
    <button class="btn gold" data-testid="practise-roots" onclick={onpractice}>
      {due ? `Review ${due} ${due === 1 ? 'root' : 'roots'}` : 'Practise roots'}
    </button>
  </header>

  <label class="sr-only" for="roots-search">Search roots</label>
  <input
    id="roots-search"
    type="search"
    bind:value={query}
    placeholder="Search: spec, look, inspect"
    data-testid="roots-search"
    autocomplete="off"
  />

  {#each GROUPS as [kind, title] (kind)}
    {@const group = shown.filter((r) => r.kind === kind)}
    {#if group.length}
      <section aria-label={title}>
        <h2>{title}</h2>
        <ul class="roots">
          {#each group as r (r.id)}
            {@const status = rootStatus(vocab.state.roots[r.id])}
            <li>
              <button
                class="row"
                data-testid="root-row"
                data-root-id={r.id}
                aria-expanded={openId === r.id}
                onclick={() => (openId = openId === r.id ? null : r.id)}
              >
                <span class="dot {status}" title={status}></span>
                <strong>{label(r)}</strong>
                <span class="meaning">{r.meaning}</span>
              </button>
              {#if openId === r.id}
                <div class="detail" data-testid="root-detail">
                  <p class="muted small">
                    {r.forms.join(', ')} · {r.from}{r.source ? ` ${r.source}` : ''}
                  </p>
                  <p>As in {r.examples.join(', ')}.</p>
                  <p>
                    Decode: <strong>{r.decode.word}</strong> ({r.decode.gloss}). {r.decode.meaning}
                  </p>
                  {#if inBank.get(r.id)?.length}
                    <p class="bank">
                      In the bank: {inBank
                        .get(r.id)!
                        .slice(0, 12)
                        .map((w) => w.headword)
                        .join(', ')}
                    </p>
                  {/if}
                </div>
              {/if}
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  {/each}
</main>

<style>
  .explorer {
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
    gap: 8px;
    justify-items: start;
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
    margin-bottom: 8px;
    font-size: 1.15rem;
  }

  .muted {
    color: var(--muted);
  }

  .small {
    font-size: 0.85rem;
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
  }

  .roots {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .row {
    display: flex;
    gap: 10px;
    align-items: baseline;
    width: 100%;
    min-height: 44px;
    padding: 10px 14px;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--surface);
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .row strong {
    font-family: var(--serif);
    font-size: 1.1rem;
  }

  .meaning {
    color: var(--muted);
  }

  .dot {
    flex: none;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 2px solid var(--border);
  }

  .dot.learning {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  .dot.known {
    border-color: var(--good);
    background: var(--good);
  }

  .detail {
    display: grid;
    gap: 6px;
    padding: 10px 14px 4px;
  }

  .bank {
    color: var(--accent-text);
  }
</style>
