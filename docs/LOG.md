# Session log

Newest first. Every session adds an entry at the top.

---

## 2026-11-30 · C4 and C5: Content batches 4 and 5

**Done**
- 316 new entries: `004-batch.json` (153, candidate positions 517 to 696) and
  `005-batch.json` (163, positions 697 to 876). The bank is now 838 entries, each with a
  "Make it academic" pair.
- 37 skips recorded in `content/skipped.txt` (28 family members of existing entries, 8
  everyday words, 1 archaic).
- Ten Haiku writers (five per batch), each part reviewed by a Sonnet reviewer, which
  changed about 75% of entries. The main fixes:
  - Misuse sentences that were nonsense or correct English became realistic learner
    errors.
  - Entries mixing two senses were narrowed.
  - Blanks where a near-synonym fitted got clues.
- Fixed four older family lists that named different words: meritocracy (under
  meritorious), languid (languish), cognition (cognizant) and patronage (patronizing)
  are now siblings. Writers had skipped those words because of them; they now have
  entries. Writers also wrongly skipped affluent, disdain, expedite and extrinsic, and
  missed unassailable; all five were added.

**Decisions**
- C4 and C5 ship in one pull request, since their drafts shared the branch.
- The usage limit cut the writers off halfway. They were resumed after the reset, so no
  work was lost.

**Notes for later sessions**
- Haiku writers misjudge "family member" (affluent is not a form of superfluous). Check
  their skips against `family` lists by hand. A family list should only hold the same
  word in other parts of speech; words that share a root belong in `siblings`.
- Some American headword spellings (polarize, rancor) come from the candidate list. The
  app accepts both spellings in answers.

**Owner to-dos**
- Nothing.

**What's next**: the plan's build and content sessions are done. F1-F3 (feedback) need
your notes from using the app.

---

## 2026-11-30 · S15: Personal FSRS tuning

**Done**
- **An optimiser in the app** (`src/lib/scheduler/tuning.ts`), since ts-fsrs has none.
  - Each candidate set of FSRS weights is scored by log loss: how well it predicted every
    real review that came 12+ hours after the one before.
  - It searches the 21 weights one at a time within the ranges FSRS allows, with a
    gentle pull towards the defaults.
  - Every fifth word's history is held out. New weights are kept only if they predict
    those held-out reviews at least 1% better, so noise is not mistaken for a pattern.
- **When it runs**: from 1,000 scored reviews, once a month by itself, a few seconds
  after the app opens. It yields between trials and takes about a second or two. The
  result is a `fsrs_tuned` event, which syncs; replay applies the latest weights to the
  whole history, as FSRS rescheduling does.
- **Progress, "Your memory model"**: reviews so far until 1,000, then when it was fitted
  and how much better it predicts, and a "Fit it now" button.
- **Tests**: synthetic learners. One forgets faster than the defaults expect: tuning
  finds it, lowers the first-review stability and keeps the fit. One matches the
  defaults: tuning keeps the defaults. An e2e test fits 1,300 reviews in the browser.

**Decisions**
- Weights live in the event log (not settings), so replay stays deterministic and both
  devices agree.
- Roots keep the default weights: their reviews are few and a different kind of item.
- `npm run simulate` is unchanged: the virtual learner uses the defaults.

**Owner to-dos**
- Nothing. It starts by itself once you pass 1,000 reviews (Progress shows the count).

**What's next**: content batches C4 and C5.

---

## 2026-11-29 · S14: Progress you can trust

**Done**
- **Growth chart** (Progress, Vocabulary size): each monthly test's estimate as a line,
  with its likely range as a band. Tap a point for its numbers. The monthly retest
  already uses fresh words (asked and studied words are excluded).
- **Production gap**: words you recognise but cannot yet produce (production open,
  under 10 days), with the closest few named.
- **Self-grading calibration**: how often a quick "Got it" (R3) holds up on the next real
  check. Shown after 5 such checks. From 10, if under 80% hold up, the 2-minute mode asks
  you to pick the meaning (R1) instead of grading yourself.
- **Two-week time check-in** (PLAN 6.7) on Today, when the last 14 days show a mismatch:
  - Sessions running 25% or more over: suggests your real time.
  - Fewer than 9 study days: suggests 5 minutes less.
  - Finishing in under 60% of the time: suggests less.
  - It shows the new-words-per-day change. "Change" or "Keep" records `time_checkin`,
    and it does not ask again for 14 days.

**Decisions**
- Time per day is worked out from answer times plus the word page for each new word,
  the same way the planner budgets, so no extra events are needed.
- The check-in suggests a change to weekday minutes only; the weekend time stays.

**Notes for later sessions**
- Fixed two reminder e2e tests that failed between midnight and 4am. They used the
  calendar date where the app uses the study day, which starts at 4am.
- The onboarding test "the placement test can be stopped and taken later" failed once in
  a full parallel run: the placement card was still showing. It passed alone and in a
  full rerun. Watch it; if it recurs, check when the card hides after the test finishes.

**What's next**: S15, personal FSRS tuning.

---

## 2026-11-29 · S13: Roots

**Done**
- **Content**: `content/roots.json` with 156 roots and affixes (52 prefixes, 88 roots,
  16 suffixes). Each has its forms, meaning, origin, 3-5 familiar examples and a "decode
  it" word with its parts. Haiku writers drafted them and a Sonnet reviewer checked
  etymology, examples and decode words. `validateRoots` runs in `npm test`.
- **Practice** (Progress, Word parts; or Today when roots are due):
  - "What does it mean?" with four meanings of the same kind, and familiar words as a
    hint.
  - Once a root has been met twice, "Decode it": a less familiar word with its parts
    hidden until you answer.
  - Each root has its own FSRS memory (`root_review` events); up to 4 new roots per
    practice.
- **Explorer**: search by form, meaning or example. Each root shows your progress (new,
  learning, known), its origin, examples, the decode word and the bank words that
  contain it.
- **Word page**: "Word parts" lists the roots found in the headword.
- **Fix**: three new cards (Roots practice, the AI help card in Settings, the reading
  paste box) were missing their padding, background and border.

**Decisions**
- Roots get their own short practice and Today card rather than steps inside the daily
  session, so the daily session stays fitted to its minutes.
- Matching roots in words is by spelling, so short forms (a-, de-, in-) are left out of
  matching to avoid false links. The entries' own `roots` field stays as written.

**What's next**: S14, progress you can trust.

---

## 2026-11-29 · S12: Reading companion

**Done**
- **Inbox, "Read with Wordhoard"**: paste an article (with an optional title) or open one
  from the reading list.
- **The reader** shows the text in the reading font.
  - Words you are learning are highlighted in gold. New bank words at your level get a
    dotted underline.
  - A count at the top gives how many of each.
  - Word forms count ("posited" finds posit, "corroborates" finds corroborate).
- **Tapping a word** opens a sheet with its definition.
  - A word you are learning: "I spotted it here" logs it as seen in the wild
    (`seen_in_wild`), and the word page shows the count.
  - Any other word, bank or not: "Add to my Inbox" captures it with its sentence (source
    "From your reading").
- **iPhone**: a second Shortcut, "Read in Wordhoard", posts the article text to
  `/api/read`. The server writes a `reading_added` event, as captures do. Settings and
  `docs/SETUP-CAPTURE.md` explain the setup, and sharing only a link gets a helpful reply.
- "Done with this" archives a reading.

**Decisions**
- A reading is an event, so it syncs and is backed up. Texts are cut to about 12,000
  characters (`fitReading`) so one event stays under the sync server's limit, even with
  quotes and line breaks.
- New words exclude bands the latest placement says you know (95% or more), so common
  words are not flagged.
- Phrases (multi-word headwords) are not matched in the reader yet.

**Owner to-dos**
- Optional: make the "Read in Wordhoard" Shortcut (Settings, Capture words).

**What's next**: S13, roots.

---

## 2026-11-29 · S11: AI sentence feedback

**Done**
- **Server** (`server/ai.ts`, `functions/api/ai/[action].ts`): `/api/ai/status`, `grade`
  and `entry`.
  - Calls the Messages API over plain HTTP with structured JSON output, with the
    server-side refusal fallback on. The SDK was tried first, but its credential helpers
    import Node modules, which a Pages Function cannot bundle without the `nodejs_compat`
    flag; a failed bundle would take the whole site down.
  - The key is the Cloudflare secret `ANTHROPIC_API_KEY`; the model is `AI_MODEL`
    (default Claude Opus 5.5).
  - A monthly cap in dollars (`AI_MONTHLY_CAP_USD`, default $3) and a daily call limit
    (`AI_DAILY_LIMIT`, default 40), counted in D1 `ai_usage`. A call only runs if its
    worst case still fits under the cap.
- **Writing step**: "Ask AI for feedback" after "Check it".
  - Shows meaning, grammar and natural, each with a tick and a note, plus a tip and a
    better version.
  - A "good" verdict ticks the self-check list; you still decide.
  - Feedback is saved (`ai_feedback`) and its tip shows in the journal.
- **Captured words**: sorting a word the bank lacks to Learn asks for a full entry in the
  background, and the word page has "Fill in this word with AI" for made entries.
  `enrichedEntry()` keeps only examples that use the word, blanks with a gap and a real
  form, and so on, and your own sentence stays first (`entry_enriched`, first one wins).
- **Settings**: an "AI help" card with an on/off switch and this month's spend.
- **`docs/SETUP-AI.md`**: the owner's steps.
- **e2e**: `e2e/steps.ts` now holds the shared answering helpers.

**Decisions**
- The default model is Opus 5.5, the best; the owner can pick a cheaper one with
  `AI_MODEL`.
  - Rough cost: 1-2 cents per feedback and about 5 cents per entry, so 5 sentences a day
    comes near the $3 cap.
  - Settings shows the real spend, so the owner can adjust.
- Grade and entry need a sync key whose account has synced, so a made-up key cannot spend
  the budget. The worst a stranger with a real key could do is use up the month's cap.
- Limits are shared by everyone, because the key is the owner's.

**Owner to-dos**
- Follow `docs/SETUP-AI.md`: make an API key, add it to Cloudflare as a secret, redeploy,
  then switch on AI help in Settings.

**What's next**: S12, the reading companion.

---

## 2026-11-29 · C3: Content batch 3

**Done**
- 177 new entries (`content/entries/003-batch.json`), candidate positions 337 to 516,
  bringing the bank to 522. Three words were skipped as family members of entries
  already written: complicit (complicity), derision (deride), protract (protracted).
- Written in five parts by Haiku writers, each reviewed by a Sonnet reviewer that fixed
  blanks where another word fitted, off-sense examples, misuse sentences that were
  actually correct English, weak "vs" boxes and doubtful origins (about 125 entries
  changed). Two entries that mixed senses were narrowed: forlorn (sad and lonely) and
  desolate (a bleak, empty place).
- "Make it academic" pairs for all 177, so every entry in the bank now has one (522).

**Decisions**
- Haiku writers with Sonnet reviewers (the owner asked for mostly Haiku); the reviewers
  caught most issues, so this pairing is worth keeping for C4 and C5.

**Notes for later sessions**
- Some blanks still admit a close synonym where the word has no cleaner clue
  (postulate/posit, plebiscite/referendum, parlance/jargon). Watch these in feedback.

**What's next**: S11, AI sentence feedback.

---

## 2026-11-29 · S10: Writing and using words

**Done**
- **Writing tasks.** Once a word's production stability reaches 10 days, the session
  ends its reviews with a writing step. U1 asks for your own sentence, usually one you
  could put in an essay on one of your subjects (Settings, "Your subjects"), sometimes a
  personal prompt by part of speech. U3 "Make it academic" shows a casual sentence to
  rewrite in essay register with the word; the two take turns where a pair exists.
- **The free check** (PLAN 12): the sentence needs 4+ words and a form of the word,
  then three self-check boxes and three model sentences (the U3 model answer first).
  Accept, or "Not quite" for one more go. "Skip for today" records an empty attempt.
- **Journal**: Progress, "Your sentences". Search, and "Copy for review", which copies
  the last week's sentences with a request to paste into a Claude chat.
- **Your sentences as blanks**: accepted sentences join the word's examples and blanks,
  and your own blanks are tried first.
- **Use it today** (U2): two words at Use or Owned on Today and in the summary; the next
  day a check-in asks "did you use these for real?" (yes or no per word).
- **Content**: `content/academic.json` with a U3 pair for all 345 entries (Haiku
  writers), checked by the validator (lengths, no word in the casual sentence, the word
  in the model). GUIDE step 6 covers pairs for new batches.
- New events: `use_today_set`, `use_logged`. New optional fields: `Cloze.mine`,
  `Entry.academic`, `Settings.subjects`.

**Decisions**
- A word asks for a new sentence after a production lapse since its last accepted one,
  or 60 days on if it is still below Owned, so Use stays earned.
- The words for "Use it today" are recorded the first time Today shows them, so both
  devices show and later ask about the same pair.
- Today's minutes now come from the plan's own estimate, which includes writing.

**Notes for later sessions**
- S11 adds AI feedback as an optional step after the self-check; the self-check stays
  the default and the fallback.

**Owner to-dos**
- Set your subjects in Settings ("Your subjects"), for example "history, politics".

**What's next**: C3, then S11.

---

## 2026-11-29 · Fix: better placement test words

The owner noticed that many placement test words were mediocre.

**Done**
- The placement pool is now ranked instead of drawn at random. A heuristic scores every
  eligible word in each frequency band (abstract meaning, moderately formal register,
  a bonus for academic words, a penalty for see-through words like "fatherhood",
  "downward", "memorisation" and two-word compounds like "getaway"). The top 110 per
  band (1,760 words) were rated 1 to 5 as test words by four Haiku helpers
  (`scripts/wordbank/placement-ratings.txt`), and the best 64 per band are kept, best
  first.
- The test asks each band's best unused word instead of a random one, so first tests
  get the best words and monthly retests move down the list.
- Bands now open with words like strategy, premise, criterion, pragmatism, nihilism,
  solipsism, insouciant; sound words, slang, field names (cardiology, pomology) and
  spelling variants are rated down.

**Decisions**
- Frequency bands are unchanged, so the scoring model and past results stay valid.
- Academic words may be slightly less known than average words of the same
  frequency, which could pull the size estimate down a little. It already leans low on
  purpose; the band-level simulation cannot measure word choice, so this is noted rather
  than tested.

**Notes for later sessions**
- The build now needs `data/raw` (fetch.py) as before; a rebuild reproduces the
  committed content exactly.

---

## 2026-10-14 · S9: More exercises and smarter corrections

**Done**
- New exercises (PLAN 5): **R2** spot the misuse (a real example against one of the
  entry's misuse sentences, then why it is wrong), **R4** closest everyday word, **P2**
  definition to word (typed, hints: first letter, number of letters), **P4** contrast
  drill (two blanks of each word, pick which fits, checked together).
- **Variety and stability**: recognition rotates R1, R2 and R4, never the same type twice
  in a row, a type failed in the last few reviews first, otherwise the least used. R3
  (self-graded) is now only in 2-minute mode. Production: P3 or P1 with the first letter
  at first, P1 until 21 days' stability, then P1 and P2 mixed.
- **Confusion tracking**: two mix-ups between the same two words (from what you picked
  or typed instead) make a pair; it gets a contrast drill every other review until two
  drills are passed after the latest mix-up.
- **Leeches**: a track with 5 lapses gets "This one keeps slipping" next time it is due:
  the word page, a box for your own memory hook (shown on the word page from then on), a
  contrast drill if it is a confusion problem, then the review. At 8 lapses it offers
  "Park it for a month". New events `leech_seen` and `word_parked`.
- Tests: 222 unit tests; e2e for varied later-day reviews, the leech step and hook, and
  a contrast drill.

**Decisions**
- P4 is a review of the word (on the track that was due), not a separately scheduled
  item: simpler, and the pair still gets drilled until settled.
- The leech restart is the review that follows (R1, or P1 with the first letter); FSRS
  already shortened the interval after the lapses.
- The planner change (parked words skipped) does not affect the simulation, so it was
  not rerun.

**Notes for later sessions**
- PLAN 6.6's tagged classic confusables (affect/effect) introduced 7 days apart is not
  built; the interference rule in candidate order covers most of it.
- P1 preferring your own sentences waits for S10's sentence journal.

**Owner to-do**
1. Merge, then use the app as normal. New exercise types appear from a word's second
   review on; drills and "keeps slipping" only when earned.

**Next:** S10 (writing and using words), C3, or F1 feedback.

---

## 2026-10-11 · Design: Wordhoard

The owner asked for a name, a distinct feel, an engaging but practical UI, and a dark mode
switch (the app looked flat and monotone, and Dark Reader turned it grey).

**Done**
- **Name: Wordhoard** (Old English "word-hord", a store of words; Seamus Heaney's
  "unlock my word-hoard"). Tagline "Words worth keeping". New mark: a gold cut gem on
  ink, in the top bar, favicon and home-screen icons.
- **Two themes**, "Paper" (light) and "Ink" (dark), plus Automatic. Switch with the
  sun/moon button in the top bar or Settings, Appearance. Kept per device, applied before
  the first paint. `darkreader-lock` tells Dark Reader to leave the app alone.
- **Switch animation** (owner's request): the new theme spreads in a circle from the
  button you tapped, then gold stars twinkle in when it turns dark, or a warm glow
  spreads when it turns light. Instant for reduced-motion users and where the browser
  lacks view transitions (iPhone needs iOS 18).
- **Design system** in `src/app.css`: colour tokens per theme, Fraunces for headings and
  headwords (bundled, works offline), gold call-to-action buttons, soft shadows, a
  colour per ladder stage (cool to gold), and small animations (switched off for
  reduced motion).
- **Today**: a hero card with a greeting, a ring for how much of today is done, plan
  chips, a gold Start button, and the week as gems that light up on study days. A "Your
  hoard" strip shows words learning and owned, with the ladder as a coloured bar.
- **Sessions**: a gold progress bar, pill tags, options that pop when right and shake
  when wrong, a feedback card, a highlighter mark under the word, and a word page with
  the definition in a gold-ruled card.
- **Summary**: "Superb session" / "Nicely done" with the score, "+N words in your hoard",
  and a few gems floating up.
- **Progress**: "Words owned" in a hero with the gem; the ladder bars in stage colours.
- **Welcome** screen, tab bar (active pill, blurred background), Settings choices and
  the top bar restyled. All old hard-coded colours and per-screen dark tweaks removed.
- Visible "Vocab" text renamed: the Shortcut is now "Add to Wordhoard", the PC bookmark
  "+Hoard", notifications and capture replies say Wordhoard.
- Tests: an e2e test for the theme button, Settings, Automatic following the device,
  and the choice surviving a reload. 214 unit tests and 58 e2e runs pass.

**Decisions**
- The repo, Cloudflare project, address, databases and storage keys keep "vocab": the
  iPhone's data is tied to them.
- The theme is a device setting (localStorage), not a synced event: a phone and a PC may
  want different ones.
- The top bar and hero cards stay dark in both themes (the iPhone status bar text is
  white over them).

**Notes for later sessions**
- Use the tokens in `src/app.css`; no hard-coded colours or `prefers-color-scheme` in
  components (CLAUDE.md, Design).
- The home-screen icon and name on the iPhone only change after removing and re-adding
  the app to the Home Screen, which would lose its data unless synced first. With sync
  on it is safe: re-add, then "I already use Wordhoard on another device".

**Owner to-do**
1. Open the preview link, try both themes (the sun/moon button), a session, Progress.
2. If you keep Dark Reader on, it should now leave the app alone; if it still dims it,
   turn it off for this site.
3. Say "merge" (this PR also holds C2's 175 words).

**Next:** F1 feedback, S9, or C3.

---

## 2026-10-10 · C2: Content batch 2

**Done**
- 175 new entries in `content/entries/002-batch.json`: candidate positions 157-336 (all
  editorial words), so the bank now has 345. All pass the checker.
- Made as the guide says: 5 Sonnet writers in parallel (35 words each), then one Opus
  reviewer per part at high effort, started as each writer finished. Reviewers changed
  26 to 35 entries per part. The commonest fixes:
  - blanks where a near-synonym fitted just as well (now with a clue, a contrast or a
    typical partner);
  - entries mixing two senses, cut to one (quash, impervious, intractable, antecedent,
    unfathomable, whimsical, derelict, jurisprudence, sedentary, inasmuch);
  - misuse sentences that were actually correct English or too silly to teach anything,
    replaced with real learner mix-ups (egregious/gregarious, sedentary/sedative,
    amiable/amicable, impervious/imperious);
  - a few facts and origins corrected (connoisseur, taxonomy, heretical and Galileo,
    zenith at noon, allay/alley), and doubtful origins removed.
- `elitist` is taught as the adjective (`elitist#adj`), the more useful form.
- One skip recorded in `content/skipped.txt`: burgeoning (same family as burgeon, whose
  entry uses "burgeoning" as its commonest form).
- `npm run validate:content -- --only FILE` reports problems in one file only, so
  parallel writers each check their own part (in `content/GUIDE.md`).

**Decisions**
- Close near-twins (moniker/nickname, paltry/meagre, pariah/outcast) can still fit some
  blanks despite clues; the first-letter hint settles them. Same standard as C1.
- `inasmuch` teaches only "because"; "insofar as" is named in its nuance for "to the
  extent that".

**Notes for later sessions**
- Give each writer and reviewer its own scratch folder by name. In C2 two writers shared
  one, overwrote each other's drafts, and one part briefly held another part's words;
  it was caught by checking each file's headwords against its list, and redone. The
  guide now says so.
- C3 takes positions 337-516 into `003-batch.json`.
- The F1 idea from C1 still stands: accept a listed near-synonym as "close" (Hard, not
  Again) in typed blanks.

**Owner to-do**
1. Skim the sample entries in the pull request. Say "merge" if they read well, or name
   any that seem off.

**Next:** F1/F2 feedback once you have used the app for a few days, S9, or C3.

---

## 2026-10-10 · S8: Reminders and backups

**Done**
- **Daily reminder**: Settings, Daily reminder. Pick a time (6:00 to 23:30), turn it on,
  allow notifications, and **Send a test**. It arrives once a day at about that time, and
  only if today's session isn't done on any device. Works in the iPhone Home Screen app
  (iOS 16.4+) and the installed PC app.
- **Web Push without packages** (`server/webpush.ts`): message encryption checked byte for
  byte against the RFC 8291 test vector, and signed (VAPID). Written by a Sonnet helper
  to a precise brief, reviewed here. The signing keys are made on first use and kept in
  the database, so there is no secret to set up.
- **The tick**: `POST /api/tick` sends due reminders and makes weekly backups. A
  scheduled GitHub Action (`.github/workflows/tick.yml`) calls it every 10 minutes.
- **Weekly backup to R2** when a bucket is bound as `BACKUPS` (optional): one normal
  backup file per account per week, which Settings, Import can read back.
- **New version prompt**: a "A new version is ready. Reload" banner on the main tabs. The
  app also switches by itself when you come back to it, unless you are mid-session or
  have typed something (S7's Inbox box made the old silent reload risky).
- Tests: 214 unit tests (push encryption, VAPID, due times, done days, gone
  subscriptions, backups) and end-to-end runs of turning reminders on, testing, changing
  the time and turning off, a done day getting no reminder, and the service worker
  loading the push handler.

**Decisions**
- A GitHub Action as the timer instead of a separate Cloudflare Worker with a cron:
  nothing for the owner to deploy or bind, free for a public repository. The cost is a
  few minutes' delay at times. The tick needs no key because repeating it is harmless.
- "Done" is decided on the device (Today has nothing left) and sent to the server, rather
  than the server replaying the log.
- Reminder times are half hours from 6:00 to 23:30, so they never fall before the 4am
  start of a study day. A reminder more than 3 hours late (the tick was down) is skipped.
- Backups to R2 stay optional: turning R2 on may ask for a payment method, and the data
  is already on the server, on each device, and in Cloudflare's 30-day database history.

**Notes for later sessions**
- The reminder text is fixed. It could say how many reviews are waiting if the device
  sent its plan's size with `done` (or a `status` call) each day.
- GitHub pauses scheduled workflows after 60 days without repository activity (it emails
  first). `docs/SETUP-REMINDERS.md` says how to re-enable it.
- iOS may stop delivering if the Home Screen app is removed; the server drops
  subscriptions the push service reports gone (404/410).

**Owner to-do**
1. Say "merge" (reminders need the live app: the tick only calls the live address).
2. On the iPhone Home Screen app: Settings, Daily reminder, pick a time, Turn on, Allow,
   then Send a test.
3. Optional: the R2 backup bucket (`docs/SETUP-REMINDERS.md`, about 5 minutes).
4. On GitHub, Actions, Tick: check the runs are green after the merge.

**Next:** C2 (content batch 2), then F2. S9 after that.

---

## 2026-10-10 · S7: Capture

**Done**
- **Inbox tab** (with a count badge): a box to type a word you just met and paste its
  sentence, the list of words waiting to be sorted, and the last few sorted. Today shows
  a card when words are waiting.
- **Sorting**: pick the word (if a whole sentence was shared, tap the word), pick the
  meaning that fits, then **Learn**, **I know it** or **Ignore**. Meanings come from the
  word bank ("Full entry") and the compact dictionary; if none fits, or the word is in no
  dictionary, you write the meaning.
- **Entries for words not in the bank**, made on the device from the chosen sense: the
  definition, your sentence as the example and a fill-in-the-blank, and a "word for this
  meaning" blank that always works. Ids are `my:headword#pos.hash`, the same on every
  device, and the entry travels as an `entry_created` event.
- **Your sentence is used**: a captured word is guessed from your own sentence, and it
  joins the word's examples and blanks (after the written ones). Captured words already
  jumped the queue (the planner takes them first, newest first).
- **iOS Shortcut "Add to Vocab"**: posts to `/api/capture` with the sync key; the server
  adds a `word_captured` event to your account and replies with a line the Shortcut shows
  as a notification. Step-by-step instructions with copy buttons in Settings, Capture
  words, and in `docs/SETUP-CAPTURE.md`.
- **PC bookmarklet "+Vocab"**: drag it from Settings to the bookmarks bar. It takes the
  selected word, the sentence around it (within its paragraph), and the page title and
  address, and opens a small app window that saves it and syncs, then closes.
- The compact dictionary (41,000 words, 4.6 MB in 26 files) now ships with the app and is
  cached for offline use.
- Fixes found on the way: the service worker answered `/api/...` page loads with the app
  (so `/api/health` in a browser tab showed the app); "sync now" during a running sync
  now waits for a second run, so a fresh capture is really sent before the bookmarklet
  window closes. The unused server `inbox` table is no longer created.
- Tests: 196 unit tests (capture parsing, dictionary forms, made entries, sorting, the
  capture endpoint, the combined bank) and 52 end-to-end runs, including the Shortcut
  path through the real server code with an iPhone and a PC, and the bookmarklet run on
  a page.

**Decisions**
- The Shortcut's captures are written by the server straight into the event log
  (device `server`) instead of a separate inbox table: one source of truth, nothing new
  in the sync protocol, and every device sees them. This is the only event the server
  creates.
- The bookmarklet opens the app itself in a small window rather than calling the server:
  the PC's installed app shares that storage, so it works offline and needs no key.
- A shared passage of more than 3 words is kept as the sentence; you tap the word in the
  Inbox. 1 to 3 words are the word itself ("insofar as").
- "I know it" on a bank word marks it known (never offered); on other words it just
  clears the Inbox.
- Two devices sorting the same capture: the first decision stands.

**Notes for later sessions**
- Made entries have no IPA, nuance, synonyms or misuse sentences. S11 (AI) could fill
  them in, and pick the sense for you (PLAN 3.3).
- Captured words in the bank show "Full entry"; a later content batch may write a full
  entry for a word you made yourself (`my:...`). Nothing links them yet.
- Android share target (PLAN 13.5) not built: not needed for iPhone and PC.
- The Shortcut and bookmark point at the address they were set up from, so set them up
  on the live app, not a preview.

**Owner to-do**
1. Open the preview link: Inbox tab, type a word and its sentence, sort it, and see it
   first in the next session. Try a word that is not in the bank (for example "sabayon")
   and one that is in no dictionary.
2. Say "merge".
3. Then on the live app: build the Shortcut on the iPhone (Settings, Capture words, How
   to make it; about 5 minutes) and drag +Vocab to the PC's bookmarks bar.
4. Capture 3 real words while reading, and check one shared on the iPhone shows up in the
   Inbox on the PC.

**Next:** S8 (reminders and backups) and C2 can run now.

---

## 2026-10-09 · S6: Sync

**Done**
- **Sync server** in the same Cloudflare Pages project as the app: `functions/api/sync.ts`
  and `functions/api/health.ts`, with the logic in `server/sync.ts`. It stores events in
  a D1 database and relays them; it never reads or changes them. Tables (events, and the
  Inbox for S7) are created on first use, so setup is dashboard clicks only.
- **One request does both directions**: the device sends its new events and gets back
  everything after its cursor (the server's row number), in pages of up to 1,000.
  Sending the same event twice is harmless.
- **Sync key**: 24 random characters plus a check character, shown as 5 groups of 5.
  Typos are caught on the device (O/0 and I/L/1 are treated as the same). The server
  only stores a hash of the key.
- **Sync engine** in the app: on open, every 3 minutes while open, when you come back to
  the app or back online, after pausing or finishing a session, and after a backup
  import. Offline just waits. Time travel never syncs.
- **Settings, Sync**: make a key, enter a key, sync now, show the key, turn off on this
  device. A clear message if the server has no database yet.
- **First launch on a new device**: "I already use Vocab on another device" takes the
  key and brings your words over, skipping the placement test.
- **Status in the top bar**: Synced, Syncing, Offline or Not synced.
- **A race fixed before it could bite**: a sync arriving while you answer could replay
  over the fresh answer in memory (the answer was saved, but the screen missed it until
  reload). The store now runs writes one at a time.
- `docs/SETUP-SYNC.md`: the owner's dashboard steps, PC install, and what to do if
  something goes wrong.
- Tests: 170 unit tests (server relay, paging, accounts kept apart, bad input; two
  devices with clocks 5 minutes apart ending with identical state; keys) and 44
  end-to-end runs, including an iPhone and a PC syncing through the real server code
  (on SQLite) both ways.

**Decisions**
- Pages Functions instead of a separate Worker: same project, same address, no CORS,
  and preview links get their own sync server. D1 is bound in the dashboard (no
  `wrangler.toml`), with a separate database for previews so testing never touches real
  data.
- The cursor is the server's row number, not a time, so an event from a device with a
  slow clock is never skipped.
- The device pushes by a time watermark (events at or after the newest it has sent).
  Re-sending a few is harmless; missing one is not.
- Joining from a device that already has data merges both; nothing is ever deleted.

**Notes for later sessions**
- S7: the `inbox` table already exists on the server (account, id, word, context, source,
  created). Captures from the iOS Shortcut and bookmarklet need an endpoint that takes
  the sync key; add it next to `functions/api/sync.ts`.
- S8: Pages Functions cannot run on a schedule. The weekly R2 backup needs a tiny
  separate Worker with a cron trigger bound to the same D1 database (or a GitHub Action
  calling an export endpoint).
- PLAN 13.3's snapshots are not needed yet: replaying thousands of events takes
  milliseconds. Revisit if start-up slows.
- The key is in the device's database, not in localStorage, so clearing site data
  unlinks the device (enter the key again).

**Owner to-do**
1. Follow `docs/SETUP-SYNC.md` steps 1-3 (create `vocab-sync` and `vocab-sync-preview`,
   bind both as `DB`, redeploy). About 10 minutes.
2. On the preview link: Settings, Sync, Make a sync key, Turn on sync. It should say
   Synced. Then say "merge".
3. After the merge, on the iPhone home-screen app: make your real key (step 4 of the
   guide). On the PC: install the app and enter the key (step 5).

**Next:** S7 (capture) and C2 can run now.

---

## 2026-10-09 · S5: Onboarding, home screen and stats

**Done**
- **Word bank as its own file** (the must-fix from C1): `virtual:word-bank` is now the
  URL of a hashed JSON file (528 KB for 170 entries; the app script fell from 718 KB to
  247 KB). The service worker caches it with a 30 MB limit, and an e2e test starts a
  session offline to prove it.
- **Placement test** (PLAN 3.1), adaptive, 50 questions (about 3 minutes): three easy
  warm-up words, then each word comes from the band where the answer tells the most
  about where your knowledge drops off, so it climbs while you know the words and
  settles at your edge. 8 made-up words spread through, and up to 10 meaning checks on
  the spot for "yes" answers near your edge. Failed checks and claimed fakes both count
  as guessing. Scoring fits a small model (the band you know half of, and how sharply
  knowledge falls) to every answer and gives a size, a range and the frontier. Saved as
  a new `placement_done` event with the raw answers, so it can be re-scored. Retests
  use fresh words; Today offers one every 30 days.
  - Meaning checks never give the answer away: about 160 of the 1,024 test words had a
    WordNet definition containing the word ("assayer: one who assays..."). The build now
    uses another clean definition where one exists and swaps in other words otherwise
    (owner's catch); the app also refuses such checks and such wrong options.
  - History: first built as a fixed 100-word list, cut to 40 at the owner's request,
    then made adaptive (owner's idea) with the evidence-weighing model and on-the-spot
    checks (Claude's addition). Simulated on the same 400 learners: fixed 40 typical
    error 13% (worst 10%: 36%); a plain up/down ladder of 50, 10% (25%); adaptive 50,
    9% (22%), with the range catching the true size 94% of the time. With heavy
    over-claimers: ladder 17% (43%), adaptive 12% (29%).
- **Onboarding** on first launch: welcome, the test (or skip), daily time (optionally
  different at weekends), first session.
- **New words chosen for you** (PLAN 3.4): candidate priority plus frontier fit, minus
  interference (near-synonyms and look-alikes of words met in the last 7 days), with
  variety in part of speech and topic at the front.
- **Today screen**: minutes, reviews, new words, why there are fewer new words when
  there are, Start or Continue, **2-minute mode** (up to 7 most at-risk reviews, no new
  words), this week's study days.
- **Progress tab**: Words Owned, the ladder, recall per track over 30 days (first review
  of a day only, not on the day a word was met), reviews due over the next 7 days and
  30-day total, weekly streak, vocabulary size.
- **Settings tab**: daily and weekend minutes, target recall (85/90/95%), busy period,
  **Export** (share sheet on iPhone, download on PC) and **Import** (adds missing events,
  never deletes), device details, and hidden **time travel** (tap the version 7 times):
  moves the clock forward by days using a separate test database.
- Bottom tab bar (Today, Progress, Settings).
- **Updates now arrive straight away** (a bug since S1, found when the preview stayed on
  the old version): the service worker waited until every window of the app was closed
  before switching to a new version, so an open tab or a home-screen app that was never
  swiped away kept the old one. It now takes over at once (`skipWaiting`,
  `clientsClaim`), and the app reloads when you are on a main tab, never mid-session or
  mid-test. Checked by upgrading the live build to this one on the same address.
- The install tip no longer shows inside apps installed on PC (other display modes).
- The store now saves a plain copy of every event, so a screen can never pass a
  reactive object the database cannot store (this broke the placement result at first).
- Tests: 145 unit tests (placement, candidate order, stats, backup, 2-minute mode) and
  38 end-to-end runs: onboarding with the full test, skipping and taking it later,
  settings changing today, busy period, backup export and import on a fresh device,
  time travel leaving real data untouched, the ladder, 2-minute mode, offline start.

**Decisions**
- Placement estimates lean low on purpose (owner's request): the reported size and band
  shares are the 30th percentile of the model's beliefs, so a lucky test never pushes new
  words too hard and retests can show real growth.
- Placement scoring assumes knowledge falls off smoothly with rarity (a logistic curve),
  which is what real vocabularies look like and lets 50 answers say a lot.
- The 1,000 commonest words are assumed known; the size counts headwords (word families),
  not every inflected form.
- Time travel never touches real data: it switches to the `vocab-test` database.
- Writing tasks (S10) still take planned time; Today leaves them out of its minutes.
- Onboarding is skipped for anyone who already has data (the owner's live app goes
  straight to Today, with a "Find your level" card).

**Notes for later sessions**
- S6 (sync): `vocab.importEvents` already merges by id and replays; sync can reuse it.
  Settings events are last-writer-wins by time, which is fine across devices.
- PLAN 3.5's 60-day surprise check for Known words is still not built (planner change).
- F1 candidates: the near-synonym "close, but the word here is X" verdict (C1 notes);
  self-grading calibration for R3 (PLAN 10) is not in Progress yet.
- The placement pool has 64 words a band. The adaptive test asks 10 or more from the
  bands around your edge, so those bands run dry after about 5 monthly tests (it then
  uses the nearest band with words left). A later build session should add more words
  per band to `placement.json` (scripts/wordbank/build.py).

**Owner to-do**
1. Open the preview link and try it, including time travel (Settings, tap the version
   7 times) if you want to see weeks pass. The test is now adaptive: 50 questions.
2. Say "merge". Then on the home-screen app: Today shows "Find your level": take the
   test, then do your first real session. From here on, one session a day.
3. Until sync (S6), tap Settings, Export once a week and save the file to Files.

**Next:** S6 (sync) and C2 can run now.

---

## 2026-10-07 · C1: Content batch 1

**Done**
- 150 new entries in `content/entries/001-batch.json`: candidate positions 0-156 (all
  from the editorial list), so the bank now has 170 words. 72 adjectives, 40 nouns, 29
  verbs, 9 adverbs; 127 formal, 23 neutral. All pass the checker.
- Made with five writers in parallel (30 words each, `content/GUIDE.md` as the brief),
  then one reviewer per part. Reviewers changed 24 to 28 of each 30 entries, mostly
  blanks where a close synonym also fitted ("possibly" for conceivably, "trace" for
  vestige), plus entries that mixed two senses (pacify, profane, buoyant, episodic),
  a few doubtful origins removed or corrected, and a handful of unnatural examples.
- Five words skipped and recorded in `content/skipped.txt` (uninterested, prejudiced,
  inexcusable: everyday words; disenfranchised, melodrama: same family as an entry).
- `content/GUIDE.md`: each batch now owns a fixed range of candidate positions (C2 is
  157-336, then steps of 180), so content sessions can run at the same time; the
  parallel writers-plus-reviewers method is described, with writers on Sonnet 5.5 and
  reviewers on Opus 5.5 at high effort from C2 on. The ROADMAP prompt names the batch.

**Decisions**
- One entry teaches one sense; other senses get a sentence in the nuance and may get
  their own entry later.
- The seven headwords that candidates.json lists in American spelling (lackluster,
  idolize, stigmatize, urbanization, fervor, meager, somber) keep that spelling as the
  id and headword, but their sentences use British spelling, with every form of both
  spellings in `forms`.
- Origins only where the writer and reviewer were both sure (118 of 150 have one).

**Notes for later sessions**
- Some blanks still allow a near-twin (tirade/rant, placate/appease, elated/thrilled).
  An app change would help: if the typed answer is one of the entry's `synonyms`, say
  "Close: that's a near-synonym. Here the word is X" and rate it Hard instead of Again.
  A good F1 item.
- **Must fix in S5 (before C3 merges):** the word bank is built into the main script
  (718 KB with 170 entries, about 4 KB per entry). Workbox only caches files up to 2 MB
  for offline use, so at about 450 entries the app would stop working offline. Move the
  bank to its own JSON file (cached and loaded at start) or raise
  `maximumFileSizeToCacheInBytes`, and add an e2e check that the bank is precached.
- `e2e/session.spec.ts` now reads answers from every file in `content/entries/`.
- A second entry is worth writing later for utilitarian (the philosophy sense) and
  perhaps impenetrable (literal) and epithet (the insult sense).
- With 170 entries, R1 distractors now come from the same part of speech for nouns,
  verbs and adjectives. Adverbs (10) still borrow from other parts of speech sometimes.

**Owner to-do:** skim about 15 entries in the pull request preview and flag anything that
reads wrong, then say "merge". After the merge the app has 170 words to teach.

**Next:** S5 (onboarding, Today screen, stats) can start now. C2 can run alongside it.

---

## 2026-10-07 · S4: Learning screens

**Done**
- **Sessions.** The Today card shows what is left of today ("5 new words, about 5 min")
  and a Start button. A session follows PLAN 7: up to 10 reviews, then each new word with
  about 5 reviews after it, then the rest, then a last check on each new word. Progress
  bar at the top; Pause goes home, and Start (now "Continue") picks up where you were,
  even after closing the app. A summary at the end: score, new words, words to look at
  again.
- **Meeting a new word (PLAN 4):** guess first (pick 1 of 4 or "No idea", not counted),
  the word page (word, pronunciation button, IPA, part of speech, definition, two
  examples from different settings, the "vs" box, and "More about..." with nuance,
  partners, essay phrases, family, opposites, look-alikes and roots), an immediate check
  with a new sentence, a fill-in-the-blank with the first letter about 5 items later, and
  a final check at the end.
- **"I know this word"** on the guess screen (PLAN 3.5): a typed fill-in-the-blank with no
  hints. Right: the word is marked Known and another new word takes its place. Wrong: it
  is taught as normal.
- **Exercises R1, R3, P1, P3**, with "I don't know" everywhere, the hint ladder (first
  letter, number of letters, meaning, then the answer), typed-answer checking (any case,
  any form of the word, British or American spelling, one-letter slips on words of 5+
  letters count as Hard), and retyping the answer after a miss. A missed item comes back
  3 items later with another sentence (at most twice per word per session).
- **Ratings** from `rateAnswer` with your usual time per exercise on this device; every
  answer is saved as it is given.
- **Pronunciation** with the phone's own text-to-speech (British voice preferred).
- **iPhone:** answers in the bottom half of the screen, 48-56px buttons, the answer box
  just under the sentence (so the keyboard cannot cover it) and focused as each typed item
  opens, autocorrect/capitalisation/spellcheck off, 20px text in the box (no zoom), safe
  areas.
- **PC keys:** 1-4 choose, Enter check/continue, Space reveal (R3, then 1-3 to grade),
  ? I don't know, H or Alt+H hint, P pronounce, Esc pause. Shown on screen only when there
  is a mouse.
- Tests: 123 unit tests (37 new: answers, spellings, sentences, distractors, session
  order, runner) and 23 end-to-end runs on the two screen sizes: a full first session at iPhone size, a miss with
  retyping and the repeat, a one-letter slip, pause and resume across a reload, "I know
  this word", answer-box checks, a keyboard-only session on desktop, and seeded history
  for R3 and P3.

**Decisions**
- **The word bank is joined at build time** (`virtual:word-bank`), so the app carries
  only the written entries plus IPA, band and spellings, not the 1.5 MB candidate list.
  New entries in `content/entries/` appear after the next build.
- **Sessions are not stored.** Every answer is an event, so a paused session is rebuilt
  from today's plan, plus any new word whose blank or final check is still to do.
- **Which exercise a review uses**, until R2, R4 and P2 exist: recognition alternates R1
  and R3 (a failed R1 comes back as R1). Production starts with P3 when you have 3 other
  words to choose from, then P1 with the first letter, then plain P1.
- **Distractors** are other entries' definitions: same part of speech first, then a
  similar frequency band, never a word listed in the "vs" box. With 20 sample entries the
  nouns, adverb and conjunction borrow from other parts of speech; C1 fixes that.
- **The guess and the word page are not reviews.** The word is added (`word_added`) when
  its page opens. The "I know this" check is saved as a review only when it fails.
- **In-session repeats are saved as reviews**, like Anki's relearning steps; FSRS-6
  handles same-day reviews.

**Notes for later sessions**
- S5: `Today.svelte` is a stand-in for the Today screen; the planner's `candidates` are
  just bank entries by priority (`bank.candidates`). Placement and frontier fit go there.
- PLAN 3.5's "surprise check in about 60 days" for Known words is not built: known words
  leave the queue. It needs a planner change (S5 or S9).
- Writing tasks (U1) are left out of sessions until S10.
- The UK IPA from ipa-dict puts stress marks before the vowel ("dʒˈʌkstɐpˌəʊz"). Fine to
  read, but a later session could move them to the start of the syllable.
- Vite prints a warning that `vite.config.ts` imports files without extensions (for its
  future native config loader). Harmless today.
- The live app will start real learning once this is merged: the 20 sample words are
  real entries, so that is fine, but the preview link keeps its data separate.

**Owner to-do:** on the pull request's preview link (not the home-screen app), tap Start
and do the whole session on your iPhone. Try a wrong answer, "I don't know", a hint,
the speaker button, "I know this word", and Pause halfway. Note anything awkward (text
size, buttons, speed, wording), then say "merge".

**Next:** S5 (onboarding, Today screen, stats). It needs C1 merged first, so C1 can run
now.

---

## 2026-10-06 · S3: Word bank pipeline

**Done**
- `scripts/wordbank/` (Python, see its README): `fetch.py` downloads Open English WordNet
  2022, ipa-dict (UK and US IPA), and Wikipedia and OpenSubtitles word counts into
  `data/raw/` (not committed); `build.py` makes `content/` in about 40 s.
- `content/candidates.json`: 3,000 words (5,849 senses): 1,471 from the editorial list,
  1,529 ranked by a model trained on it. Each has frequency band, IPA, word family,
  British/American spellings where they differ, and the editorial `tag`.
- `content/placement.json`: 16 frequency bands (headword ranks 1,000 to 42,000) with 64
  ordinary words each plus glosses, and 250 fake words.
- `content/dictionary/`: short definitions for 41,312 words, one file per letter (4.6 MB).
- Entry format `src/lib/content/types.ts`, checker `src/lib/content/validate.ts`
  (`npm run validate:content`, part of `npm test`), with 10 tests that break a good entry
  in each way and confirm it is caught.
- `content/GUIDE.md` for content sessions; `content/skipped.txt` for words they skip.
- 20 sample entries in `content/entries/000-sample.json` (laconic, posit, salient,
  corroborate, tenuous, mitigate, ubiquitous, ostensibly, albeit, cogent, tacit,
  exacerbate, nuance, pragmatic, ephemeral, juxtapose, dichotomy, undermine, sycophant,
  concede), all passing the checker.

**Decisions**
- **No Wiktionary:** cloud sessions cannot reach kaikki.org. WordNet supplies senses,
  glosses and families; origin stories are written by content sessions only when sure.
  PLAN 11.3 updated.
- **Academic-ness needs judgement.** Frequency features alone ranked encyclopedic words
  (rugby, rural, anime) high and missed laconic, cogent and tacit. Fix: an editorial list
  (`scripts/wordbank/curated.txt`, about 1,600 words in 18 groups) plus a logistic
  regression trained on it to rank the remaining frontier words.
- Frontier is zipf 1.9 to 3.9 (headword ranks about 6,000 to 38,000). Editorial words
  bypass it; very common editorial words are there for an academic sense (qualify,
  founder) and rank last.
- Inflected forms ("appointed") and transparent derivatives ("unhappiness") of a more
  common word are folded into it. WordNet's "colloquial" and "disparaging" labels apply to
  whole synonym groups, so they only filter non-editorial words.
- The entry schema is TypeScript types plus the checker, not a separate JSON Schema file,
  so the app and the checks share one definition.

**Notes for later sessions**
- S4: load entries from `content/entries/*.json`; join `candidates.json` by `headword`
  for IPA, band and spellings. Accept both spellings in typed answers. Example 1 of each
  entry is the "guess first" sentence. Distractors for R1 and R4 come from other entries'
  `definition` and `everyday` of the same part of speech.
- S5: `placement.json` bands have `size` (headwords in the band) for the vocabulary
  estimate; the planner's `candidates` should be entry ids ordered by candidate priority
  and frontier fit.
- S7: `content/dictionary/{letter}.json` maps word to `[[pos, gloss], ...]`.
- The learned half of the candidate list is noisy toward the end; content sessions skip
  weak words and record them in `content/skipped.txt`.
- Rebuilding needs the venv (`scripts/wordbank/requirements.txt`), not installed by the
  session hook on purpose.

**Owner to-do:** skim a few sample entries in the pull request, then say "merge".

**Next:** S4, the learning screens. C1 (the first 150 entries) can now run alongside it.

---

## 2026-10-06 · S2: The scheduler and time tailoring

**Done**
- `src/lib/scheduler/`:
  - FSRS memory per track (ts-fsrs 5, FSRS-6), updated by the reducer on every review
  - the 4am study day
  - ratings from answers (PLAN 6.2), with the usual answer time per exercise and device
  - the stage ladder, including dropping back down
  - the unlock and sibling rules
  - the daily planner: due reviews most at risk first, writing tasks, new words; time
    budget from your pace; heavy-day throttle; catch-up mode; "busy week ahead" mode;
    weekend minutes; "what's left today" after studying
- The simulation (`src/lib/scheduler/simulation.ts`, `npm run simulate`): a virtual
  learner on the real planner and reducer. Results in `docs/SIMULATION.md`; they set
  `NEW_WORDS_BY_MINUTES` and the PLAN 6.7 table.
- New event type `sentence_written` (U1/U3 sentence with an accepted verdict), needed for
  the Use and Owned stages. New settings `busyStart` and `busyEnd`. `ReviewRecord` now
  keeps the device. No review events have been written anywhere yet, so nothing old
  needed migrating.
- Tests: 76 unit tests, including the planner rules, FSRS matching ts-fsrs run directly,
  and a simulation whose day-by-day state equals a full replay of its events.

**Decisions**
- **Recognition retires once production has been passed.** After the first passed
  production review, recognition is not scheduled on its own. The simulation showed about
  25% fewer daily reviews and more words reaching Use and Owned, with the same recall.
  PLAN 5 and 6.3 updated.
- **Priority each day: reviews, then writing tasks, then new words**, which fill the time
  left up to the day's most. Writing tasks are capped at the day's new-word target + 2.
- **New-word targets (most per day): 5 min 3, 10 min 3, 15 min 5, 20 min 6, 30 min 7,
  45 min 10.** These are the smallest targets within 10% of the best "Use or Owned after
  6 months" (steadier days than the very best). Typical steady day at 15 min: 33 reviews,
  3 writing tasks, 3 new words.
- Every word needs one accepted sentence to reach Use, so writing costs about a minute
  per word. That is the main reason 15 minutes gives about 3 new words a day, not the 5
  the plan first guessed.
- FSRS minute-based learning steps are off. The session runner places in-session repeats,
  and FSRS-6 handles same-day reviews. Lapses only count failed reviews at least 12 hours
  after the previous one.
- Heavy-day throttle: compares today's due reviews with the average reviews per study
  day over the last 14 days (introduction days excluded); only active after 14 days of
  history.

**Notes for later sessions**
- S3/S5: the planner takes `candidates` (bank entry ids, best first). Priority scoring and
  the 7-day interference rule for confusables (PLAN 3.4, 6.6) belong in building that list.
- S4: during an introduction, record every check on the **recognition** track (including
  the first-letter blank). Use `rateAnswer` with `usualResponseMs(state, exercise,
  deviceId)`. Exercise choice per review (PLAN 5) is not built yet.
- S5: pass `tzOffsetMinutes = -new Date().getTimezoneOffset()`. Plans can include
  writing tasks before S10 builds them; show them as "coming soon" or leave them out of
  the session until then. Busy-period and weekend settings need UI.
- S9: contrast drills are not in the planner yet. Leech counts are in `Memory.lapses`.
- S15: memory is computed with default FSRS parameters. When personal parameters arrive,
  replay should read the final parameters first, then rebuild every memory with them.
- ts-fsrs counts elapsed days by UTC calendar day, so a review just after UTC midnight
  can look a day later to FSRS. That only matters for late-night study, and it is small.

**Owner to-do**
1. Read the Results table in `docs/SIMULATION.md` (2 minutes) and tell me your daily
   time. 15 minutes means about 3 new words, 3 sentences and 33 reviews on a typical day.
2. Say "merge". Nothing changes on screen yet; the planner is used from S4.

**Next:** S3, the word bank pipeline.

---

## 2026-10-06 · Setup: Cloudflare and iPhone

**Done**
- The owner connected Cloudflare Pages: project `vocab-build`, live at
  https://vocab-build.pages.dev, built from `main`.
- The owner installed the app on the iPhone home screen. "Works offline" shows Ready, and
  the app opens in Airplane Mode.
- Pull request previews work: the Cloudflare bot comments on each pull request with a
  per-commit Preview URL and a Branch Preview URL (the branch name, shortened, e.g.
  `claude-vocab-app-design-gz0b.vocab-build.pages.dev`).
- Recorded the address in `CLAUDE.md` and ticked Day 0 and S1's owner steps in the ROADMAP.

**Notes for later sessions**
- The first attempt to create the Pages project failed with Cloudflare's "An unknown
  error occurred", then later went through. If it happens again: check the account email
  is verified, retry, or try another browser.
- Cloud sessions cannot reach `pages.dev` (network policy). The owner can allow it under
  the environment's Network access settings if a session ever needs to check the live
  site.

**Owner to-do:** say "merge".

**Next:** S2, the scheduler and time tailoring.

---

## 2026-10-06 · S1: Foundations

**Done**
- Repo layout: `docs/` (PLAN, ROADMAP, this log, Cloudflare guide), `CLAUDE.md`, `README.md`.
- App skeleton: Svelte 5, Vite 8, TypeScript. Installable PWA (vite-plugin-pwa) that
  works offline. iPhone home-screen setup: icon, full-screen mode, white status-bar text
  over the indigo header, safe areas.
- Icons: a ladder (the "knowing a word is a ladder" idea), top rung in amber. Drawn by
  `scripts/make_icons.py`; the same drawing is in `public/favicon.svg` and
  `src/lib/Logo.svelte`.
- Data layer:
  - event types: `word_added`, `word_status_set`, `note_set`, `review`,
    `settings_changed`
  - `EventLog`: IndexedDB through Dexie, with a device id per install
  - the replay reducer, plus `applyEvent` for cheap updates after a local action
  - the `vocab` store the UI uses
- Placeholder home screen. It shows "Works offline", saved events, storage protection,
  device id and build version, plus an install tip when opened in a browser tab.
- Tests:
  - 19 unit tests, including a two-device sync simulation with clocks 5 minutes apart
  - 8 end-to-end tests on an iPhone-size and a desktop screen: home, storage survives a
    reload, manifest and icons, works offline
- Cloud-session startup hook (`.claude/hooks/session-start.sh`) runs `npm install`.

**Decisions**
- Event time = `max(clock, latest event + 1)`. Without it, an edit made on a device whose
  clock is behind could sort before the thing it edits, and be lost on replay. A test
  covers this.
- Canonical event order is (time, id), so every device replays identically.
- The reducer ignores unknown event types and events about words never added, so an
  older app version can still read a log written by a newer one.
- Pinned `@playwright/test` 1.56.1 (matches the preinstalled Chromium) and TypeScript
  6.x (svelte-check does not support 7).

**Notes for later sessions**
- S2: ts-fsrs is available on npm (5.x). FSRS state should be computed from
  `word.reviews` during replay or on demand. Keep the reducer free of clock reads; pass
  "now" into planning functions instead.
- S2 or later: replay is fast at today's sizes; add snapshots only when measurements
  say so.
- S4: the base font is 17px; keep inputs at 16px or more so iOS does not zoom.
- S6: decide between Cloudflare Pages Functions (same project as the app, likely
  simpler) and a separate Worker for the sync API.

**Owner to-do**
1. Merge this into `main` (say "merge" in the session).
2. Connect Cloudflare: `docs/SETUP-CLOUDFLARE.md` (about 10 minutes).
3. On your iPhone, add the app to your home screen and check it opens in Airplane Mode.

**Next:** S2, the scheduler and time tailoring. S3, the word bank pipeline, can run in
a second session on the same day.
