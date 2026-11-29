import { formIn } from '../content/capture';
import type { Cloze, Entry, Example, Misuse, Register, Setting } from '../content/types';
import { plain } from './text';

// Checks an entry the AI wrote for a captured word (PLAN 12) before it replaces the one
// made on the device. The model is asked for the full format; anything that does not fit
// (an example without the word, a blank without a gap) is dropped, and a field left with
// too little falls back to what the made entry had. Your own sentences always stay.

const SETTINGS: Setting[] = ['conversation', 'news', 'fiction', 'academic', 'formal'];
const REGISTERS: Register[] = ['formal', 'neutral', 'informal'];

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const field = (value: unknown, name: string): unknown =>
  value && typeof value === 'object' ? (value as Record<string, unknown>)[name] : undefined;

function strings(value: unknown, max: number, each = 80): string[] {
  const out: string[] = [];
  for (const item of list(value)) {
    const text = plain(item, each);
    if (text && !out.includes(text)) out.push(text);
    if (out.length === max) break;
  }
  return out;
}

/** The made entry with the AI's fields, or null if the answer is not usable at all. */
export function enrichedEntry(base: Entry, raw: unknown): Entry | null {
  if (!raw || typeof raw !== 'object') return null;
  const headword = base.headword.toLowerCase();

  const forms = [...base.forms];
  for (const form of strings(field(raw, 'forms'), 8, 40)) {
    const f = form.toLowerCase();
    if (/^[a-z][a-z'-]*$/.test(f) && f !== headword && !forms.includes(f)) forms.push(f);
  }
  const allForms = [base.headword, ...forms];

  const examples: Example[] = [];
  for (const item of list(field(raw, 'examples'))) {
    const text = plain(field(item, 'text'), 300);
    const setting = field(item, 'setting') as Setting;
    const form = text ? formIn(text, allForms) : null;
    if (!text || !form || !SETTINGS.includes(setting)) continue;
    if (examples.some((x) => x.text === text)) continue;
    examples.push({ text, form, setting });
    if (examples.length === 6) break;
  }
  // Too few good examples means the answer missed the word: keep the made entry.
  if (examples.length < 3) return null;

  const cloze: Cloze[] = [];
  for (const item of list(field(raw, 'cloze'))) {
    const text = plain(field(item, 'text'), 300);
    const answer = plain(field(item, 'answer'), 40).toLowerCase();
    if (text.split('___').length !== 2) continue;
    if (!allForms.some((f) => f.toLowerCase() === answer)) continue;
    cloze.push({ text, answer });
    if (cloze.length === 3) break;
  }

  const misuse: Misuse[] = [];
  for (const item of list(field(raw, 'misuse'))) {
    const text = plain(field(item, 'text'), 300);
    const why = plain(field(item, 'why'), 300);
    if (text && why && formIn(text, allForms)) misuse.push({ text, why });
    if (misuse.length === 2) break;
  }

  const pairs = (name: string, key: 'vs' | 'note') =>
    list(field(raw, name))
      .map((item) => ({
        word: plain(field(item, 'word'), 40),
        [key]: plain(field(item, key), 200),
      }))
      .filter((x) => x.word && x[key])
      .slice(0, 4);

  const register = field(raw, 'register') as Register;
  const mine = (x: Example) => x.setting === 'captured';
  return {
    ...base,
    sense: plain(field(raw, 'sense'), 60) || base.sense,
    forms,
    definition: plain(field(raw, 'definition'), 200) || base.definition,
    register: REGISTERS.includes(register) ? register : base.register,
    nuance: plain(field(raw, 'nuance'), 500) || base.nuance,
    everyday: plain(field(raw, 'everyday'), 60) || base.everyday,
    // Your sentence first: it is the one you met the word in.
    examples: [...base.examples.filter(mine), ...examples],
    cloze: [...cloze, ...base.cloze.filter((c) => c.mine)],
    misuse: misuse.length ? misuse : base.misuse,
    partners: strings(field(raw, 'partners'), 6),
    phrases: strings(field(raw, 'phrases'), 4),
    family: strings(field(raw, 'family'), 6, 40),
    synonyms: pairs('synonyms', 'vs') as Entry['synonyms'],
    antonyms: strings(field(raw, 'antonyms'), 4, 40),
    confusables: pairs('confusables', 'note') as Entry['confusables'],
    byAi: true,
  };
}
