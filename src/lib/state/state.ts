import type { Feedback } from '../ai/types';
import type { Entry } from '../content/types';
import type {
  CaptureSorted,
  CaptureSource,
  NoteField,
  PlacementAnswer,
  PlacementResult,
  Rating,
  Settings,
  Track,
  WordSource,
  WordStatus,
} from '../events/types';
import type { RootProgress } from '../roots/roots';
import type { Memory } from '../scheduler/memory';

/** Everything the app knows, rebuilt by replaying the event log. Never stored. */
export interface State {
  settings: Settings;
  /** Your words, keyed by word-bank entry id. */
  words: Record<string, UserWord>;
  /** Placement tests taken, oldest first. */
  placements: PlacementRecord[];
  /** Captured words (the Inbox, sorted or not), keyed by the capture event's id. */
  captures: Record<string, Capture>;
  /** Entries made on the device for captured words not in the bank, keyed by id. */
  entries: Record<string, Entry>;
  /** "Use it today" (U2): the words set for each study day (the first set recorded wins). */
  useToday: Record<number, string[]>;
  /** Check-in answers, keyed "day:entryId": true if you used the word. */
  useLog: Record<string, boolean>;
  /** AI feedback on your sentences, keyed by feedbackKey(entryId, text). */
  feedback: Record<string, Feedback>;
  /** Texts for the reading companion, by id. */
  readings: Record<string, Reading>;
  /** Times each word was seen in the wild (PLAN 9), by entry id. */
  seen: Record<string, number>;
  /** Roots practised (ROADMAP S13), by root id. */
  roots: Record<string, RootProgress>;
  /** Study days the fortnightly time check-in was answered on (PLAN 6.7). */
  timeCheckIns: number[];
  /** Your own FSRS weights (ROADMAP S15), or null for the defaults. */
  weights: number[] | null;
  /** Every tuning run, kept or not. */
  tunings: { t: number; reviews: number; lossBefore: number; lossAfter: number; kept: boolean }[];
  /** Number of events replayed. */
  eventCount: number;
  /** Time of the latest event replayed, or 0 for an empty log. */
  latestEventTime: number;
}

export interface UserWord {
  entryId: string;
  addedAt: number;
  source: WordSource;
  status: WordStatus;
  /** Sentences the word was captured from, oldest first, without duplicates. */
  contexts: string[];
  notes: Partial<Record<NoteField, string>>;
  reviews: Record<Track, ReviewRecord[]>;
  /** FSRS memory per track, or null before the track's first review. */
  memory: Record<Track, Memory | null>;
  /** Sentences written for usage tasks, oldest first. */
  sentences: SentenceRecord[];
  /** Lapses each track had when its leech step was last shown (PLAN 6.5). */
  leechSeen?: Partial<Record<Track, number>>;
  /** Parked (no reviews) until this time, if set. */
  parkedUntil?: number;
}

export interface ReviewRecord {
  t: number;
  /** Device the review was done on (typing speed differs between phone and PC). */
  device: string;
  exercise: string;
  correct: boolean;
  rating: Rating;
  ms: number;
  hintsUsed: number;
  answer?: string;
  promptId?: string;
  chose?: string;
}

export interface PlacementRecord {
  t: number;
  answers: PlacementAnswer[];
  result: PlacementResult;
}

export interface Capture {
  id: string;
  t: number;
  word: string;
  context?: string;
  source: CaptureSource;
  title?: string;
  url?: string;
  /** How it was sorted, or undefined while it waits in the Inbox. */
  sorted?: { t: number; decision: CaptureSorted['decision']; entryId?: string };
}

export interface Reading {
  id: string;
  t: number;
  text: string;
  source: 'app' | 'shortcut';
  title?: string;
  url?: string;
  archived?: boolean;
}

export interface SentenceRecord {
  t: number;
  exercise: string;
  text: string;
  accepted: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  dailyMinutes: 15,
  weekendMinutes: null,
  targetRetention: 0.9,
  busyStart: null,
  busyEnd: null,
};

export function emptyState(): State {
  return {
    settings: { ...DEFAULT_SETTINGS },
    words: {},
    placements: [],
    captures: {},
    entries: {},
    useToday: {},
    useLog: {},
    feedback: {},
    readings: {},
    seen: {},
    roots: {},
    timeCheckIns: [],
    weights: null,
    tunings: [],
    eventCount: 0,
    latestEventTime: 0,
  };
}

/** The key for a sentence's AI feedback in `State.feedback`. */
export function feedbackKey(entryId: string, text: string): string {
  return `${entryId}\n${text.trim()}`;
}
