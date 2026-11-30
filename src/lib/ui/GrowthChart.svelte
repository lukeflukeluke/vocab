<script lang="ts">
  import type { PlacementRecord } from '../state/state';

  // Vocabulary size from each placement test, over time (PLAN 10): the estimate as a line
  // with markers, its likely range as a faint band. One series, so no legend; the heading
  // names it. Hover or tap a point for its numbers; a list gives the same for screen
  // readers.

  interface Props {
    tests: readonly PlacementRecord[];
  }

  let { tests }: Props = $props();

  const W = 320;
  const H = 150;
  const PAD = { top: 12, right: 14, bottom: 26, left: 44 };

  const points = $derived(
    tests
      .filter((p) => p.result.size > 0)
      .map((p) => ({ t: p.t, size: p.result.size, low: p.result.low, high: p.result.high })),
  );
  const span = $derived.by(() => {
    const t0 = points[0]?.t ?? 0;
    const t1 = points.at(-1)?.t ?? 1;
    const lo = Math.min(...points.map((p) => p.low));
    const hi = Math.max(...points.map((p) => p.high));
    const pad = (hi - lo) * 0.1 || 500;
    return { t0, t1: t1 === t0 ? t0 + 1 : t1, lo: Math.max(0, lo - pad), hi: hi + pad };
  });
  const x = (t: number) =>
    PAD.left + ((t - span.t0) / (span.t1 - span.t0)) * (W - PAD.left - PAD.right);
  const y = (v: number) =>
    PAD.top + (1 - (v - span.lo) / (span.hi - span.lo)) * (H - PAD.top - PAD.bottom);

  const line = $derived(points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t)},${y(p.size)}`).join(''));
  const band = $derived(
    points.length
      ? `M${points.map((p) => `${x(p.t)},${y(p.high)}`).join('L')}L${[...points]
          .reverse()
          .map((p) => `${x(p.t)},${y(p.low)}`)
          .join('L')}Z`
      : '',
  );
  const ticks = $derived(
    [span.lo, (span.lo + span.hi) / 2, span.hi].map((v) => Math.round(v / 500) * 500),
  );

  let active = $state<number | null>(null);
  const activePoint = $derived(active === null ? undefined : points[active]);
  const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));
  const date = (t: number) =>
    new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
</script>

<figure class="growth" data-testid="growth-chart">
  <svg viewBox="0 0 {W} {H}" role="img" aria-label="Vocabulary size at each test">
    {#each ticks as v (v)}
      <line class="grid" x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} />
      <text class="axis" x={PAD.left - 6} y={y(v)} text-anchor="end" dominant-baseline="middle"
        >{k(v)}</text
      >
    {/each}
    <path class="band" d={band} />
    <path class="line" d={line} />
    {#each points as p, i (p.t)}
      <circle class="dot" cx={x(p.t)} cy={y(p.size)} r="4.5" />
      <!-- A larger, invisible target for hover and tap. -->
      <circle
        class="hit"
        cx={x(p.t)}
        cy={y(p.size)}
        r="16"
        role="presentation"
        onpointerenter={() => (active = i)}
        onpointerleave={(e) => {
          if (e.pointerType === 'mouse') active = null;
        }}
        onclick={() => (active = i)}
      />
    {/each}
    {#each [points[0], points.at(-1)] as p, i (i)}
      {#if p}
        <text class="axis" x={x(p.t)} y={H - 6} text-anchor={i ? 'end' : 'start'}>{date(p.t)}</text>
      {/if}
    {/each}
  </svg>
  {#if activePoint}
    {@const p = activePoint}
    <p class="tip" role="status">
      {date(p.t)}: about <strong>{p.size.toLocaleString('en-GB')}</strong> words (likely
      {p.low.toLocaleString('en-GB')} to {p.high.toLocaleString('en-GB')})
    </p>
  {/if}
  <ul class="sr-only">
    {#each points as p (p.t)}
      <li>{date(p.t)}: about {p.size} words, likely {p.low} to {p.high}</li>
    {/each}
  </ul>
</figure>

<style>
  .growth {
    display: grid;
    gap: 6px;
    margin: 0;
  }

  svg {
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .grid {
    stroke: var(--border);
    stroke-width: 1;
  }

  .axis {
    fill: var(--muted);
    font-size: 10px;
  }

  .band {
    fill: var(--accent-soft);
    opacity: 0.8;
  }

  .line {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  .dot {
    fill: var(--accent);
    stroke: var(--surface);
    stroke-width: 2;
  }

  .hit {
    fill: transparent;
    cursor: pointer;
  }

  .tip {
    margin: 0;
    font-size: 0.9rem;
  }
</style>
