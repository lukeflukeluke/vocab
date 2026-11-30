// Every change to your data is an event appended to the log. The log is the only source
// of truth: progress, schedules and stats are all rebuilt by replaying it (see
// src/lib/state/reducer.ts). Stored events are never edited or deleted.
//
// Changing an existing payload shape breaks replay of old events. Add a new event type
// instead, and keep the reducer able to read every type ever written.

import type { Feedback } from '../ai/types';
import type { Entry } from '../content/types';

export type Track = 'recognition' | 'production';

/** FSRS ratings: 1 Again, 2 Hard, 3 Good, 4 Easy. */
export type Rating = 1 | 2 | 3 | 4;

/** Where a word entered your pool. */
export type WordSource = 'bank' | 'captured';

/** Active words are being learned. The others are out of the learning queue. */
export type WordStatus = 'active' | 'known' | 'suspended' | 'ignored';

/** Free-text fields you can write on a word. */
export type NoteField = 'note' | 'mnemonic';

export interface Settings {
  /** Minutes per day on weekdays (and on weekends when weekendMinutes is null). */
  dailyMinutes: number;
  /** Minutes per day on Saturday and Sunday, or null to use dailyMinutes. */
  weekendMinutes: number | null;
  /** Target probability of recall when a review falls due. */
  targetRetention: number;
  /**
   * "Busy week ahead": local dates (YYYY-MM-DD) of a busy period, or null. New words
   * pause a few days before it starts and until it ends, so the busy days stay light.
   */
  busyStart: string | null;
  busyEnd: string | null;
  /** Your subjects ("history", "economics"), for essay writing prompts (PLAN 3.6). */
  subjects?: string[];
  /** AI help on (PLAN 12): sentence feedback and entries for captured words. */
  ai?: boolean;
}

export interface EventMeta {
  /** Random UUID. */
  id: string;
  /**
   * Milliseconds since the Unix epoch. Never earlier than any event this device had
   * already seen, so causes always sort before effects even when device clocks disagree.
   */
  t: number;
  /** Id of the device that created the event. */
  device: string;
  /** Schema version of the event envelope. */
  v: 1;
}

export interface WordAdded {
  type: 'word_added';
  /** Word-bank entry id (one sense of one word). */
  entryId: string;
  source: WordSource;
  /** The sentence the word was captured from, if any. */
  context?: string;
}

export interface WordStatusSet {
  type: 'word_status_set';
  entryId: string;
  status: WordStatus;
}

export interface NoteSet {
  type: 'note_set';
  entryId: string;
  field: NoteField;
  text: string;
}

export interface ReviewDone {
  type: 'review';
  entryId: string;
  track: Track;
  /** Exercise id from PLAN.md section 5, e.g. "R1" or "P1". */
  exercise: string;
  correct: boolean;
  rating: Rating;
  /** Time from showing the prompt to answering. */
  ms: number;
  hintsUsed: number;
  /** What was typed or picked. */
  answer?: string;
  /** Which example or cloze sentence was shown, so it is not repeated soon. */
  promptId?: string;
  /** Entry id of the wrong word that was chosen, for confusion tracking. */
  chose?: string;
}

/** A sentence written for a usage task (U1 or U3), with its verdict. */
export interface SentenceWritten {
  type: 'sentence_written';
  entryId: string;
  /** Exercise id from PLAN.md section 5: "U1" or "U3". */
  exercise: string;
  text: string;
  /** Whether it used the word correctly (from the self-check or AI feedback). */
  accepted: boolean;
}

/** One item of the placement test (PLAN 3.1). */
export interface PlacementAnswer {
  word: string;
  /** Frequency band (1-16) of a real word; absent for a fake word. */
  band?: number;
  /** "Yes, I know it". */
  yes: boolean;
  /** The meaning check on a "yes" word: true passed, false failed, absent if not asked. */
  checked?: boolean;
}

/** The result worked out from the answers (src/lib/placement/score.ts). */
export interface PlacementResult {
  /** Share of each band's words you know, after corrections, 0 to 1. */
  bands: { band: number; known: number }[];
  /** Estimated vocabulary size (words) and a likely range. */
  size: number;
  low: number;
  high: number;
  /** Share of fake words you said yes to. */
  falseAlarms: number;
  /** Bands where you know roughly 30-80%: where new words come from. */
  frontier: number[];
}

/** A finished placement test. The answers are kept so the result can be worked out again. */
export interface PlacementDone {
  type: 'placement_done';
  answers: PlacementAnswer[];
  result: PlacementResult;
}

/**
 * The "This one keeps slipping" step was shown for a track with this many lapses
 * (PLAN 6.5), so it is not shown again until the next threshold.
 */
export interface LeechSeen {
  type: 'leech_seen';
  entryId: string;
  track: Track;
  lapses: number;
}

/** A stubborn word set aside (PLAN 6.5): no reviews until `until` (ms since epoch). */
export interface WordParked {
  type: 'word_parked';
  entryId: string;
  until: number;
}

/** "Use it today" (U2): the words picked for a study day, the first time Today shows them. */
export interface UseTodaySet {
  type: 'use_today_set';
  /** Study day (days since 1970-01-01, local, 4am start). */
  day: number;
  entryIds: string[];
}

/** The next day's check-in: did you use the word? */
export interface UseLogged {
  type: 'use_logged';
  entryId: string;
  /** The study day the word was set for. */
  day: number;
  used: boolean;
}

/** Where a captured word came from (PLAN 13.5). */
export type CaptureSource = 'app' | 'shortcut' | 'bookmarklet' | 'reader';

/**
 * A word met in the wild, waiting in the Inbox to be sorted (PLAN 3.3). The iOS Shortcut's
 * captures are written by the sync server (device "server"), the others on the device.
 */
export interface WordCaptured {
  type: 'word_captured';
  /**
   * The word as it was met, in any form ("posited"). Empty when only a passage was shared;
   * the word is then picked from `context` in the Inbox.
   */
  word: string;
  /** The sentence (or passage) it was in. */
  context?: string;
  source: CaptureSource;
  /** The page it was captured from. */
  title?: string;
  url?: string;
}

/** An Inbox item sorted: learn it, already known, or ignore. */
export interface CaptureSorted {
  type: 'capture_sorted';
  /** Event id of the `word_captured` event. */
  captureId: string;
  decision: 'learn' | 'known' | 'ignore';
  /** The entry it was linked to, if any. */
  entryId?: string;
}

/**
 * A word-bank entry made on the device for a captured word that is not in the bank,
 * from the compact dictionary (or a meaning you wrote). Ids start with "my:".
 */
export interface EntryCreated {
  type: 'entry_created';
  entry: Entry;
}

/** The longest text kept for reading (characters); longer texts are cut (fitReading). */
export const MAX_READING_CHARS = 12_000;

/**
 * A text to read in the reading companion (PLAN 9): pasted in the app, or sent from the
 * iPhone "Read in Wordhoard" Shortcut (written by the server, device "server"). The
 * event's id is the reading's id.
 */
export interface ReadingAdded {
  type: 'reading_added';
  text: string;
  source: 'app' | 'shortcut';
  title?: string;
  url?: string;
}

/** A reading put away (it leaves the list; the text stays in the log). */
export interface ReadingArchived {
  type: 'reading_archived';
  readingId: string;
}

/** You met a word you are learning in real reading ("seen in the wild", PLAN 9). */
export interface SeenInWild {
  type: 'seen_in_wild';
  entryId: string;
  readingId?: string;
  sentence?: string;
}

/** A roots practice answer (ROADMAP S13): M, what the root means; D, decode a word. */
export interface RootReviewed {
  type: 'root_review';
  rootId: string;
  exercise: 'M' | 'D';
  correct: boolean;
  rating: Rating;
}

/**
 * The fortnightly time check-in was answered (PLAN 6.7): the daily minutes you chose
 * (changed or kept). It is not asked again for 14 days.
 */
export interface TimeCheckInDone {
  type: 'time_checkin';
  day: number;
  minutes: number;
  changed: boolean;
}

/**
 * FSRS parameters fitted to your own reviews (ROADMAP S15). `w` is the 21 FSRS-6
 * weights, or null when the fit was no better than what you had (the check is still
 * recorded, so it waits a month). Replay uses the latest non-null `w` for every review.
 */
export interface FsrsTuned {
  type: 'fsrs_tuned';
  w: number[] | null;
  /** Reviews the fit used. */
  reviews: number;
  /** Average log loss (lower is better) before and after. */
  lossBefore: number;
  lossAfter: number;
}

/** AI feedback on a sentence you wrote (PLAN 12), kept to show in the journal. */
export interface AiFeedbackGiven {
  type: 'ai_feedback';
  entryId: string;
  text: string;
  feedback: Feedback;
}

/**
 * A fuller entry written by AI for a word you made an entry for (PLAN 12). It replaces
 * the made entry with the same id; the first one wins.
 */
export interface EntryEnriched {
  type: 'entry_enriched';
  entry: Entry;
}

export interface SettingsChanged {
  type: 'settings_changed';
  patch: Partial<Settings>;
}

export type EventBody =
  | WordAdded
  | WordStatusSet
  | NoteSet
  | ReviewDone
  | SentenceWritten
  | SettingsChanged
  | PlacementDone
  | WordCaptured
  | CaptureSorted
  | EntryCreated
  | LeechSeen
  | WordParked
  | UseTodaySet
  | UseLogged
  | AiFeedbackGiven
  | EntryEnriched
  | ReadingAdded
  | ReadingArchived
  | SeenInWild
  | RootReviewed
  | TimeCheckInDone
  | FsrsTuned;

export type VocabEvent = EventMeta & EventBody;

export type EventType = EventBody['type'];
