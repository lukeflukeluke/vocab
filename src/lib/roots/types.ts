// The roots module (PLAN 9, ROADMAP S13): about 150 high-yield roots and affixes, kept in
// content/roots.json and checked by validateRoots (src/lib/content/validate.ts).

export type RootKind = 'prefix' | 'root' | 'suffix';

export interface Root {
  /** Lowercase letters: "bene", "spec", "cracy". */
  id: string;
  kind: RootKind;
  /** Spellings inside English words, id first: ["spec", "spect", "spic"]. */
  forms: string[];
  /** Short: "good, well", "look". */
  meaning: string;
  from: 'Latin' | 'Greek' | 'French' | 'Old English';
  /** The original word, when sure: "specere". */
  source?: string;
  /** 3-5 familiar words that contain it. */
  examples: string[];
  /** A less familiar word to work out from its parts ("decode it"). */
  decode: { word: string; meaning: string; gloss: string };
}
