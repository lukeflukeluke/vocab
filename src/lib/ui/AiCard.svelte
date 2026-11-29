<script lang="ts">
  import { aiStatus } from '../ai/ai';
  import type { AiUsage } from '../ai/types';
  import { timeTravelDays } from '../clock';
  import { vocab } from '../state/store.svelte';
  import { syncer } from '../sync/sync.svelte';

  // Settings: AI help (PLAN 12, ROADMAP S11). Feedback on sentences you write, and full
  // entries for captured words. Optional, with a monthly budget set on the server.

  const on = $derived(vocab.state.settings.ai === true);
  let usage = $state<AiUsage | null>(null);
  let error = $state<string | null>(null);

  $effect(() => {
    if (!on || !syncer.key) return;
    let current = true;
    void aiStatus().then((answer) => {
      if (!current) return;
      if (answer.ok) {
        usage = answer.result;
        error = null;
      } else {
        error = answer.message;
      }
    });
    return () => {
      current = false;
    };
  });

  const dollars = (n: number) => `$${n.toFixed(2)}`;

  function toggle(event: Event) {
    const checked = (event.currentTarget as HTMLInputElement).checked;
    void vocab.record({ type: 'settings_changed', patch: { ai: checked } });
  }
</script>

<section class="card" data-testid="ai-card" aria-labelledby="ai-heading">
  <h2 id="ai-heading">AI help</h2>
  <p class="muted small">
    Optional. Feedback on the sentences you write (meaning, grammar, how natural it sounds, a tip),
    and full entries for words you capture that the bank does not have. Without it you get the
    self-check list and model sentences.
  </p>
  {#if timeTravelDays() !== null}
    <p class="small">Not available in time travel.</p>
  {:else if !syncer.key}
    <p class="small">Turn on sync first (above): AI help goes through the sync server.</p>
  {:else}
    <label class="toggle">
      <input type="checkbox" checked={on} onchange={toggle} data-testid="ai-toggle" />
      <span>Use AI help</span>
    </label>
    {#if on}
      {#if error}
        <p class="small bad" role="status">{error}</p>
      {:else if usage && !usage.enabled}
        <p class="small" data-testid="ai-status">
          Not set up on the server yet. The steps are in docs/SETUP-AI.md (about 10 minutes).
        </p>
      {:else if usage}
        <p class="small" data-testid="ai-status">
          {dollars(usage.spent)} of {dollars(usage.cap)} used this month. {usage.callsToday} of
          {usage.dailyLimit} today.
        </p>
      {/if}
    {/if}
  {/if}
</section>

<style>
  .card {
    display: grid;
    gap: 10px;
    padding: 18px 20px;
    border-radius: var(--radius);
    background: var(--surface);
    border: 1px solid var(--border);
  }

  h2,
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

  .toggle {
    display: flex;
    gap: 10px;
    align-items: center;
    min-height: 44px;
    font-weight: 600;
    cursor: pointer;
  }

  .toggle input {
    width: 22px;
    height: 22px;
    margin: 0;
    accent-color: var(--brand);
  }
</style>
