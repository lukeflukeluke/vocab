// Checks every word-bank entry in content/entries/*.json.
//
//   npm run validate:content                    check all entries
//   npm run validate:content -- --preview FILE  also print FILE as readable Markdown
//   npm run validate:content -- --only FILE     report problems in FILE's entries only
//                                               (checks still see every file, e.g. for
//                                               duplicate ids)
//
// Exits with 1 if any entry fails a check.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Entry } from '../src/lib/content/types';
import { validateAcademic, validateRoots, validateEntries } from '../src/lib/content/validate';

const root = new URL('../content/', import.meta.url).pathname;
const entriesDir = join(root, 'entries');

const candidates = new Set(
  (
    JSON.parse(readFileSync(join(root, 'candidates.json'), 'utf8')) as {
      candidates: { word: string }[];
    }
  ).candidates.map((c) => c.word),
);

const files = readdirSync(entriesDir)
  .filter((f) => f.endsWith('.json'))
  .sort();
const entries: Entry[] = [];
for (const file of files) {
  const data = JSON.parse(readFileSync(join(entriesDir, file), 'utf8')) as unknown;
  if (!Array.isArray(data)) {
    console.error(`${file}: must be a JSON array of entries`);
    process.exit(1);
  }
  entries.push(...(data as Entry[]));
}

const onlyAt = process.argv.indexOf('--only');
const onlyFile = onlyAt === -1 ? null : process.argv[onlyAt + 1];
if (onlyAt !== -1 && !onlyFile) throw new Error('--only needs a file name');
const onlyIds = onlyFile
  ? new Set(
      (JSON.parse(readFileSync(join(entriesDir, onlyFile), 'utf8')) as Entry[]).map((e) => e.id),
    )
  : null;

// "Make it academic" pairs (U3), kept beside the entries.
const academicFile = join(root, 'academic.json');
const academic = existsSync(academicFile)
  ? (JSON.parse(readFileSync(academicFile, 'utf8')) as Record<string, object>)
  : {};

// Roots and affixes (ROADMAP S13).
const rootsFile = join(root, 'roots.json');
const roots = existsSync(rootsFile)
  ? (JSON.parse(readFileSync(rootsFile, 'utf8')) as unknown[])
  : [];

const issues = [
  ...validateEntries(entries, candidates),
  ...validateAcademic(academic, entries),
  ...validateRoots(roots),
].filter((issue) => !onlyIds || onlyIds.has(issue.id));
for (const issue of issues) console.error(`${issue.id}  ${issue.field}: ${issue.message}`);
console.log(
  `${entries.length} entries in ${files.length} files, ${Object.keys(academic).length} academic pairs, ${roots.length} roots, ${issues.length} problems`,
);

const previewAt = process.argv.indexOf('--preview');
if (previewAt !== -1) {
  const file = process.argv[previewAt + 1];
  if (!file) throw new Error('--preview needs a file name');
  const batch = JSON.parse(readFileSync(join(entriesDir, file), 'utf8')) as Entry[];
  console.log();
  for (const e of batch) {
    console.log(`### ${e.headword} (${e.pos}): ${e.sense}`);
    console.log(`${e.definition} *${e.register}; everyday: ${e.everyday}*\n`);
    console.log(`${e.nuance}\n`);
    for (const x of e.examples) console.log(`- (${x.setting}) ${x.text}`);
    for (const c of e.cloze) console.log(`- blank: ${c.text} → ${c.answer}`);
    for (const m of e.misuse) console.log(`- wrong: ${m.text} (${m.why})`);
    console.log(`- vs: ${e.synonyms.map((s) => `${s.word}: ${s.vs}`).join(' / ')}\n`);
  }
}

process.exit(issues.length ? 1 : 0);
