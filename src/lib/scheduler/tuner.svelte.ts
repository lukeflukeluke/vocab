import { default_w } from 'ts-fsrs';
import { now, timeTravelDays } from '../clock';
import { vocab } from '../state/store.svelte';
import { trainingData, tune, tuningDue } from './tuning';

// Runs personal FSRS tuning (S15) on the device: once a month by itself when there are
// enough reviews, or when asked from Progress. It yields between trials so the app stays
// responsive, and records the result as a `fsrs_tuned` event, which syncs.

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

class Tuner {
  running = $state(false);

  async run(force = false): Promise<void> {
    if (this.running || timeTravelDays() !== null) return;
    const state = vocab.state;
    const data = trainingData(state);
    if (!(force ? data.scored > 0 : tuningDue(state, now(), data))) return;
    this.running = true;
    try {
      const result = await tune(data, state.weights ?? default_w, pause);
      await vocab.record({
        type: 'fsrs_tuned',
        w: result.better ? result.w : null,
        reviews: data.scored,
        lossBefore: Number(result.lossBefore.toFixed(5)),
        lossAfter: Number(result.lossAfter.toFixed(5)),
      });
    } finally {
      this.running = false;
    }
  }
}

export const tuner = new Tuner();
