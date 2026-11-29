<script lang="ts">
  import type { BankEntry } from '../../content/bank';
  import { modelSentences, SELF_CHECKS, wordUsed } from '../../session/writing';

  // A writing task (PLAN 5, Usage): U1 writes your own sentence from a prompt, U3 makes a
  // casual sentence academic. Then the free check (PLAN 12): tick the self-check list
  // against three model sentences, and accept it or have another go.

  interface Props {
    entry: BankEntry;
    exercise: 'U1' | 'U3';
    prompt: string;
    /** Called for each verdict: your sentence and whether you accepted it. */
    onsave: (text: string, accepted: boolean) => void;
    oncontinue: () => void;
  }

  let { entry, exercise, prompt, onsave, oncontinue }: Props = $props();

  let text = $state('');
  let phase = $state<'writing' | 'checking' | 'done'>('writing');
  let ticks = $state<boolean[]>(SELF_CHECKS.map(() => false));
  let tries = $state(0);
  let accepted = $state(false);

  const words = $derived(text.trim().split(/\s+/).filter(Boolean).length);
  const used = $derived(wordUsed(text, entry));
  const models = $derived(modelSentences(entry, exercise));
  const allTicked = $derived(ticks.every(Boolean));

  function check() {
    if (words < 4 || !used) return;
    ticks = SELF_CHECKS.map(() => false);
    phase = 'checking';
  }

  function verdict(ok: boolean) {
    onsave(text.trim(), ok);
    tries += 1;
    accepted = ok;
    if (ok || tries >= 2) phase = 'done';
    else phase = 'writing';
  }
</script>

<div class="write">
  {#if exercise === 'U3'}
    <h2 class="question">Make it academic</h2>
    <p class="casual" data-testid="casual">{prompt}</p>
    <p class="muted">
      Rewrite this for an essay, using <strong>{entry.headword}</strong>.
    </p>
  {:else}
    <h2 class="question" data-testid="write-prompt">{prompt}</h2>
  {/if}
  <p class="meaning"><strong>{entry.headword}</strong> {entry.definition}</p>

  {#if phase === 'writing'}
    <label class="sr-only" for="sentence">Your sentence</label>
    <textarea
      id="sentence"
      bind:value={text}
      rows="3"
      data-testid="sentence"
      autocapitalize="sentences"
      placeholder="Your sentence"></textarea>
    {#if words >= 4 && !used}
      <p class="bad small" role="status">
        Use <strong>{entry.headword}</strong> (any form of it) in your sentence.
      </p>
    {:else if tries === 1}
      <p class="muted small">Have another go, then check it again.</p>
    {/if}
    <button
      class="btn primary wide"
      data-testid="check-sentence"
      disabled={words < 4 || !used}
      onclick={check}
    >
      Check it
    </button>
    <button
      class="btn quiet wide"
      data-testid="skip-writing"
      onclick={() => {
        // An empty, unaccepted attempt: today's task is done, the word asks again later.
        if (tries === 0) onsave('', false);
        oncontinue();
      }}
    >
      Skip for today
    </button>
  {:else if phase === 'checking'}
    <p class="yours" data-testid="your-sentence">{text.trim()}</p>
    <fieldset class="checks">
      <legend>Check your sentence</legend>
      {#each SELF_CHECKS as label, i (i)}
        <label class="check">
          <input type="checkbox" bind:checked={ticks[i]} data-testid="self-check" />
          <span>{label}</span>
        </label>
      {/each}
    </fieldset>
    <section class="models" aria-label="Model sentences">
      <p class="eyebrow">Compare with</p>
      <ul>
        {#each models as m, i (i)}<li>{m}</li>{/each}
      </ul>
    </section>
    <button
      class="btn primary wide"
      data-testid="accept-sentence"
      disabled={!allTicked}
      onclick={() => verdict(true)}
    >
      It's right, save it
    </button>
    <button class="btn wide" data-testid="not-quite" onclick={() => verdict(false)}>
      Not quite
    </button>
  {:else}
    <p class="result" class:good={accepted} role="status">
      {accepted
        ? 'Saved to your sentence journal. It will come back as a blank to fill.'
        : 'No problem. It comes back another day.'}
    </p>
    <button class="btn primary wide" data-testid="continue" onclick={oncontinue}>Continue</button>
  {/if}
</div>

<style>
  .write {
    display: grid;
    gap: 14px;
  }

  .question {
    margin: 0;
    font-size: 1.3rem;
    line-height: 1.3;
  }

  .casual,
  .yours {
    margin: 0;
    padding: 14px 16px;
    border-radius: 14px;
    background: var(--surface);
    box-shadow: var(--shadow);
    font-family: var(--serif);
    font-size: 1.15rem;
  }

  .casual {
    border-left: 4px solid var(--muted);
    font-style: italic;
  }

  .yours {
    border-left: 4px solid var(--accent);
  }

  .meaning {
    margin: 0;
    color: var(--muted);
    font-size: 0.92rem;
  }

  .meaning strong {
    color: var(--text);
    font-family: var(--serif);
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

  .bad {
    color: var(--bad);
  }

  textarea {
    width: 100%;
    padding: 12px 14px;
    border: 2px solid var(--border);
    border-radius: 14px;
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 1.1rem;
    resize: vertical;
  }

  textarea:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 4px var(--accent-soft);
    outline: none;
  }

  .checks {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    margin-bottom: 8px;
    padding: 0;
    font-weight: 700;
  }

  .check {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    cursor: pointer;
  }

  .check input {
    flex: none;
    width: 22px;
    height: 22px;
    margin: 1px 0 0;
    accent-color: var(--brand);
  }

  .models {
    display: grid;
    gap: 6px;
    padding: 12px 14px;
    border-radius: 14px;
    background: var(--surface-2);
  }

  .models ul {
    display: grid;
    gap: 6px;
    margin: 0;
    padding-left: 1.1em;
    font-family: var(--serif);
  }

  .result {
    color: var(--muted);
    font-weight: 600;
  }

  .result.good {
    color: var(--good);
  }
</style>
