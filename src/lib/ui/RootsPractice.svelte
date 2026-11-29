<script lang="ts">
  import { now as clockNow } from '../clock';
  import { ROOTS, rootById } from '../roots/data';
  import {
    buildRootPractice,
    decodeOptions,
    hiddenGloss,
    meaningOptions,
    rootRating,
    type RootStep,
  } from '../roots/roots';
  import { vocab } from '../state/store.svelte';
  import { syncer } from '../sync/sync.svelte';

  // A short roots practice (ROADMAP S13): what does this root mean, and "decode it" for
  // roots met before. Every answer is a root_review event; the list is built once when
  // the practice opens.

  interface Props {
    onclose: () => void;
  }

  let { onclose }: Props = $props();

  // svelte-ignore state_referenced_locally
  const steps: RootStep[] = buildRootPractice(vocab.state, ROOTS, clockNow());
  let index = $state(0);
  let chosen = $state<string | null>(null);
  let right = $state(0);

  const step = $derived(steps[index]);
  const root = $derived(step ? rootById.get(step.rootId) : undefined);
  const options = $derived(
    step && root
      ? step.kind === 'meaning'
        ? meaningOptions(root, ROOTS, step.key)
        : decodeOptions(root, ROOTS, step.key)
      : [],
  );
  const isNew = $derived(Boolean(step && !vocab.state.roots[step.rootId]));

  async function answer(id: string) {
    if (chosen || !step) return;
    chosen = id;
    const correct = id === step.rootId;
    if (correct) right += 1;
    await vocab.record({
      type: 'root_review',
      rootId: step.rootId,
      exercise: step.kind === 'meaning' ? 'M' : 'D',
      correct,
      rating: rootRating(correct),
    });
  }

  function next() {
    chosen = null;
    index += 1;
    if (index >= steps.length) void syncer.syncNow();
  }

  const KIND = { prefix: 'prefix', root: 'root', suffix: 'suffix' } as const;
  const shown = (forms: string[], kind: string) =>
    forms
      .slice(0, 3)
      .map((f) => (kind === 'prefix' ? `${f}-` : kind === 'suffix' ? `-${f}` : f))
      .join(' / ');
</script>

<main class="practice" data-testid="roots-practice">
  <div class="top">
    <button class="btn quiet back" onclick={onclose}>{step ? 'Stop' : 'Back'}</button>
    {#if step}<span class="count">{index + 1} of {steps.length}</span>{/if}
  </div>

  {#if !steps.length}
    <section class="card done">
      <h1>All caught up</h1>
      <p class="muted">No roots are due, and you have met every root in the list.</p>
    </section>
  {:else if step && root}
    <section
      class="card question"
      data-testid="root-step"
      data-kind={step.kind}
      data-root-id={root.id}
    >
      {#if step.kind === 'meaning'}
        <p class="eyebrow">{isNew ? `New ${KIND[root.kind]}` : KIND[root.kind]}</p>
        <h1 class="form">{shown(root.forms, root.kind)}</h1>
        <p class="hint">as in {root.examples.slice(0, 3).join(', ')}</p>
        <h2>What does it mean?</h2>
      {:else}
        <p class="eyebrow">Decode it</p>
        <h1 class="form word">{root.decode.word}</h1>
        <p class="hint">{chosen ? root.decode.gloss : hiddenGloss(root.decode.gloss)}</p>
        <h2>What might it mean?</h2>
      {/if}

      <div class="options">
        {#each options as o (o.id)}
          <button
            class="option"
            class:right={chosen && o.id === root.id}
            class:wrong={chosen === o.id && o.id !== root.id}
            disabled={chosen !== null}
            data-option-id={o.id}
            onclick={() => answer(o.id)}
          >
            {o.label}
          </button>
        {/each}
      </div>

      {#if chosen}
        <div class="after" role="status">
          <p class:good={chosen === root.id} class:bad={chosen !== root.id}>
            {chosen === root.id ? 'Right.' : 'Not quite.'}
            <strong>{shown(root.forms, root.kind)}</strong> means "{root.meaning}"{root.source
              ? `, from ${root.from} ${root.source}`
              : ` (${root.from})`}.
          </p>
          {#if step.kind === 'decode'}
            <p><strong>{root.decode.word}</strong>: {root.decode.meaning}</p>
          {:else}
            <p class="muted">Also in: {root.examples.join(', ')}.</p>
          {/if}
          <button class="btn primary wide" data-testid="continue" onclick={next}>Continue</button>
        </div>
      {/if}
    </section>
  {:else}
    <section class="card done" data-testid="roots-done">
      <h1>Done</h1>
      <p>{right} of {steps.length} right.</p>
      <button class="btn primary wide" onclick={onclose}>Back</button>
    </section>
  {/if}
</main>

<style>
  .practice {
    display: grid;
    gap: 16px;
    max-width: 600px;
    margin: 0 auto;
    padding: 16px calc(env(safe-area-inset-right) + 16px) calc(env(safe-area-inset-bottom) + 24px)
      calc(env(safe-area-inset-left) + 16px);
  }

  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .back {
    padding-left: 0;
  }

  .count {
    color: var(--muted);
    font-size: 0.9rem;
  }

  .card {
    display: grid;
    gap: 12px;
    padding: 18px 20px;
    border-radius: var(--radius);
    background: var(--surface);
    border: 1px solid var(--border);
  }

  h1,
  h2,
  p {
    margin: 0;
  }

  .form {
    font-size: 2.4rem;
    line-height: 1.1;
  }

  .word {
    font-size: 2rem;
  }

  h2 {
    font-size: 1.1rem;
  }

  .hint {
    color: var(--muted);
  }

  .options {
    display: grid;
    gap: 8px;
  }

  .option {
    min-height: 48px;
    padding: 10px 14px;
    border: 2px solid var(--border);
    border-radius: 12px;
    background: var(--surface);
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .option.right {
    border-color: var(--good);
    animation: pop 0.25s ease-out;
  }

  .option.wrong {
    border-color: var(--bad);
    animation: shake 0.3s ease-out;
  }

  .option:disabled {
    cursor: default;
  }

  .after {
    display: grid;
    gap: 8px;
  }

  .good {
    color: var(--good);
  }

  .bad {
    color: var(--bad);
  }

  .muted {
    color: var(--muted);
  }
</style>
