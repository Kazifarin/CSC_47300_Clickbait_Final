# Course Cram: Team Tickets, Waves and Merge Plan

Dec 5, 2026 · Rahat Hossain

> Snapshot of the live team plan (with the wave map and Status dropdowns): https://claude.ai/artifact/QXcGm13pZ3HKqxKNV4LEok

Four people build Course Cram in four parallel lanes across seven waves, 48 tickets in all. Each wave ends with a planned merge into `main`, in a fixed order, followed by a checkpoint test. The product plan is in `docs/course-cram-plan.md`; the code outline is on the `course-cram-scaffold` branch.

## How the work is split

### Lanes

| Lane | Owner | Owns | Main folders |
| --- | --- | --- | --- |
| R | Rahat | Live tutor (gate, voice, chat, classifier), session and event log, repo setup; merges every wave | `src/lib/tutor`, `src/lib/session`, `app/api/voice`, `next.config.ts`, `package.json` |
| P | Pritom | Checkers, problem generators, Test rubric and evaluator, hints, evidence | `src/lib/checker`, `src/lib/generator`, `app/api/evaluate`, `tests/fixtures`, hint and mistake files in `src/content` |
| M | Megabean | Handwriting pad, code editor and sandbox, lesson player, Watch page | `src/components/pad`, `src/components/editor`, `src/components/lesson`, `app/api/ink`, Watch and Practice pages |
| F | Firdosi | Course upload and map, topic summary and links, Test screens, results, dashboard, pitch | `src/lib/ingest`, `app/api/{ingest,map,links}`, `src/components/{map,test,dashboard}`, course map, Test and dashboard pages |

Lanes follow roles A to D in the plan. Swap owners if someone's skills fit another lane better, but keep the lanes themselves intact. Rahat's lane is the heaviest, because the live tutor is the hardest part; whoever finishes a wave early pairs with Rahat.

### The wave rule

A ticket depends only on tickets in earlier waves, or on earlier tickets in its own lane. That lets all four lanes work at the same time without waiting on each other.

A few tickets are marked **interface**. They call a function or event that already exists in the scaffold as a stub, and another lane fills in the real behaviour during the same wave. They are built against the stub and get real behaviour at the merge.

A wave ends when its merge plan passes, not at a fixed time. If the rules allow work before the event, finish Waves 0 and 1 before kickoff.

### Tickets

- **ID:** lane letter, wave, number. P2.1 is Pritom's first ticket in Wave 2.
- **Branch:** `<name>/<ticket-id>-<short-name>`, for example `pritom/P2.1-ibp-checker`.
- **Status:** Not started, In progress, In review, Merged or Blocked. Each wave table has a Status dropdown.
- **Done when:** the test that proves the ticket works. A ticket isn't done until that test passes on the owner's branch.

## Doability review

Every ticket can be built with the libraries already installed in the scaffold. But the must-ship waves alone are about 30 hours per person, more than a two-day event allows unless Waves 0 to 2 happen beforehand. Checked on Dec 5, 2026 against the installed package versions.

### Checked against the installed libraries

| Area | Tickets | What was checked | Result |
| --- | --- | --- | --- |
| Math checking | P1.2, P2.1 | Compute Engine 0.173 differentiates ½x·e^(2x) − ¼e^(2x) and compares it with x·e^(2x) at 4 random points | Match at every point; the wrong-sign version is clearly different |
| Voice tokens | R1.2 | `@google/genai` 3.7 has `authTokens.create` with uses, expiry and Live constraints | Available; Gemini Developer API only, `v1alpha` |
| Tutor control | R1.2, R3.1 | Live config: automatic activity detection can be turned off; a barge-in setting exists; text turns via `sendClientContent` | Available; see the design decision below |
| Outside links | F3.1 | The `googleSearch` tool and grounding results with web addresses | Available |
| PDF text | F1.1 | unpdf `extractText` returns one string per page | Page numbers work |
| Web workers | M5.1 | Next 16 (Turbopack) supports `new Worker(...)`; a plain file in `public/` skips bundling entirely | Works |

Not checked, because they need an account or a real voice: the Mathpix digital ink request format (M1.2), and Gemini Live voice quality in Spanish and French (R5.1).

### The design decision to make first

By default, Gemini Live replies whenever the student stops talking. That breaks the core rule that the app decides when the tutor speaks. R1.2 has to settle how the tutor can hear the student without replying on its own.

- **Option A:** reuse Master Leeter's approach. Its README describes automatic replies turned off and a `verify:token` check for silence control. Check this first.
- **Option B, the safe fallback:** the tutor's Live session receives only text turns from the gate and never hears the microphone, so it cannot reply on its own. Student speech is transcribed separately: the browser detects each utterance, and `/api/transcribe` sends the clip to a Gemini text model. This adds about a second, which is fine because the tutor waits for the student to finish anyway.

### Riskiest tickets

| Tickets | Risk | Fallback |
| --- | --- | --- |
| R1.2, R3.1 voice tutor | Silence control, audio playback, venue network | Option B above; chat on the same transcript |
| M1.2, M2.2 handwriting reading | Messy writing, delay, tall expressions | Typed entry on the same rows |
| P2.1 checker | Parsing student notation, especially the ∫ … dx part of a line | The strict grammar from P1.1; "I can't check this form yet" |
| F1.2 map builder | Model output not matching the schema | Validate and retry once; a cached result for the demo |
| M5.1, M5.2 sandbox and tracer | Bigger than they look | Ship only "your heap vs. the correct heap"; feature flag off |

### Workload

Sizes in each "How to build" list: S is about 2 hours, M about 3, L about 6, for a student developer using AI coding help. Treat them as ±50%.

| Person | Waves 0–4 (must ship) | Waves 5–6 (stretch and release) | Total |
| --- | --- | --- | --- |
| Rahat | 33 h | 12 h | 45 h |
| Pritom | 32 h | 7 h | 39 h |
| Megabean | 31 h | 14 h | 45 h |
| Firdosi | 29 h | 8 h | 37 h |

A two-day event probably gives each person 14 to 16 focused hours. So:

- **If the rules allow prep,** finish Waves 0 to 2 before the event, about 15 hours each.
- **If they don't,** expect Wave 5 to be cut. Then cut in this order: the exam-date plan in F4.2, the accessibility pass (M4.2), outside links (F3.1), and finally live voice, demoing the tutor in chat.
- **Megabean has the heaviest Wave 5.** If it goes ahead, Firdosi pairs on M5.2.
- **Consider Firdosi as integrator.** Rahat's lane is the critical path, and running every merge adds to it.

### Changes made in this review

- The evaluation harness moved from Rahat (was R3.2) to Pritom, folded into P4.2. There are now 48 tickets.
- New routes, each owned by its ticket: `/api/transcribe` (R1.2, option B), `/api/tutor` (R2.1), `/api/classify` (R2.2), `/api/summary` (F2.2).
- Model names go in environment variables (`GEMINI_TEXT_MODEL`, `GEMINI_LIVE_MODEL`), because the available models change.

## Wave map

*Diagram (wave map · 7 waves × 4 lanes, 48 tickets): see the [live plan](https://claude.ai/artifact/QXcGm13pZ3HKqxKNV4LEok).*

Read each column as one wave and each row as one person's lane. Each dashed line is a merge gate: Waves 3 onward start only after checkpoints 1 and 2 pass, and the stretch wave starts only after a "go" at checkpoints 3 and 4.

## Wave 0: Kickoff

**Goal:** a shared `main` that everyone can run, with automatic checks, plus the accounts and sample materials Wave 1 needs. About one hour.

| ID | Owner | Ticket | Depends on | Done when | Status |
| --- | --- | --- | --- | --- | --- |
| R0.1 | Rahat | Repo ready: merge `course-cram-scaffold` into `main`; add `.gitattributes` (LF line endings); GitHub Actions running `npm ci`, typecheck, lint, test and build; protect `main`; pull request template; get the Gemini API key | — | Checks pass on `main`, and a test pull request shows them as required | In progress |
| P0.1 | Pritom | Local setup: Node 20.9 or newer, clone, `npm install`, run tests and the dev server; read the plan's checker and test sections | — | `npm test` and `npm run dev` work on their machine | Not started |
| M0.1 | Megabean | Local setup, plus a Mathpix account and app keys; find a tablet and stylus for testing and the demo | — | Keys shared privately, never committed; stylus on hand | Not started |
| F0.1 | Firdosi | Sample course packet: invented Calc II syllabus, integration-by-parts notes and problem set, and an Algorithms syllabus, as PDFs; pick the OpenStax link and one paywalled link | — | Files in `src/content/sample-packet`, reviewed by one teammate | In review |

### How to build Wave 0

Open a ticket for its steps. Size: S about 2 hours, M about 3, L about 6.

- R0.1 Repo ready · M · low risk
  1. Open a pull request from `course-cram-scaffold` into `main` and merge it.
  2. Add `.gitattributes` with `* text=auto eol=lf`, plus `*.pdf binary` and `*.pptx binary`. Run `git add --renormalize .` and commit.
  3. Add `.github/workflows/ci.yml`: Node 22, then `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
  4. In GitHub settings, protect `main`: require the CI check and one review.
  5. Add `.github/pull_request_template.md`: ticket IDs, what changed, how it was tested, shared files touched.
  6. Create a Gemini API key in Google AI Studio and share it in the private team chat.
- P0.1 Local setup · S · low risk
  1. Install Node.js 20.9 or newer (LTS), clone the repo, run `npm install`, `npm test`, `npm run dev`.
  2. Read "How the checker handles calculus" and "Tests and evidence" in `docs/course-cram-plan.md`.
  3. Read the stubs in `src/lib/checker` and the seed lines in `tests/fixtures/ibp-lines.json`.
- M0.1 Local setup, Mathpix and stylus · S · low risk
  1. Do the same setup as P0.1.
  2. Create a Mathpix account and an app key. New accounts get test credit, and digital-ink sessions are free for the first 1,000.
  3. Get a tablet with a stylus (iPad with Pencil, Surface, or an Android tablet with a pen) and confirm the browser reports pen pressure.
- F0.1 Sample course packet · M · low risk
  1. Calc II syllabus, 1 to 2 pages: units in order (Integration Techniques, Applications of Integration, Sequences and Series), exam dates, "Exam 2 covers Chapter 3", grade weights.
  2. Two pages of notes on integration by parts: the LIATE rule and one worked example, ∫ x e^(2x) dx.
  3. A 6-question problem set: indefinite, definite, and one "choose a method" question.
  4. A one-page Algorithms syllabus that includes heapsort.
  5. Export each as a text PDF (for example from Google Docs), not a scan, into `src/content/sample-packet/`.

### Merge after Wave 0

**Order:**

1. **R0.1 (Rahat)** first. It creates the `main` everyone branches from, and the line-ending rule.
2. **F0.1 (Firdosi)** second. It only adds files.

P0.1 and M0.1 produce no code.

**Watch out for:**

- **Line endings.** Adding `.gitattributes` and running `git add --renormalize .` rewrites line endings in one commit. Do it in R0.1 before anyone branches, then everyone clones fresh. Otherwise Windows machines show every file as changed, as the Office Hours Live files already do.
- **Secrets.** Keys go in `.env.local` and a private team chat, never in the repo. `.env.example` lists names only.
- **Large files.** Keep sample PDFs to a few MB. No recordings in git.

**After merging:** tag `wave-0`. Everyone starts Wave 1 branches from that tag.

## Wave 1: Foundations

**Goal:** each lane proves its riskiest building block on its own: events, voice, math checking, ink, handwriting reading, and course ingest.

| ID | Owner | Ticket | Depends on | Done when | Status |
| --- | --- | --- | --- | --- | --- |
| R1.1 | Rahat | Event bus and session store: typed events from `SessionEvent`, IndexedDB storage, append-only log, a dev panel listing events | R0.1 | Stub pad and tutor can publish and read events; the log survives a page reload | In review |
| R1.2 | Rahat | Voice spike: `/api/voice/token` issues a short-lived Gemini Live token; browser connects with automatic replies off; speaks a scripted sentence only on a button press; captions both ways | R0.1 | Tutor never speaks unprompted in a 5-minute test; captions match speech | In progress |
| P1.1 | Pritom | Line grammar and fixtures: accepted notation (e^{2x} vs exp, "u = x" lines vs "=" chains, where dx goes); expand `tests/fixtures/ibp-lines.json` to 20+ labelled lines | R0.1 | Grammar written in `src/lib/checker/calculus/README.md`; fixtures reviewed by Megabean | In review |
| P1.2 | Pritom | Numeric equivalence: `numericallyEqual` and `derivativeOf` with Compute Engine; random points, tolerance, skip undefined points; choose browser or SymPy | R0.1 | 10 unit tests pass, including ln x and trig cases | In review |
| M1.1 | Megabean | Ink canvas: ruled lines, smooth strokes, each stroke assigned to the line its middle falls on, palm rejection, undo per stroke; strokes saved in `Line.strokes` | R0.1 | Strokes on 3 lines land on the right lines, with a stylus and with a mouse | In progress |
| M1.2 | Megabean | Recognition spike: `/api/ink/token` issues a short-lived Mathpix token; one line's strokes become LaTeX with a confidence score | M1.1, M0.1 | 10 sample lines read, with the time per line recorded | In progress |
| F1.1 | Firdosi | Ingest: `/api/ingest` extracts PDF text with page numbers; links are marked Read, Partly read or Couldn't read, with a reason | R0.1, F0.1 | Sample packet ingested; the paywalled link shows Couldn't read and why | In review |
| F1.2 | Firdosi | Map builder: `/api/map` turns ingested text into the `Course` schema with citations; uncited topics flagged "Not found in your materials"; built topics use the authored skill lists | F1.1 | Sample packet gives the Calc II map in syllabus order, every topic cited; integration-by-parts skill IDs match `skills.json` | In progress |

### How to build Wave 1

- R1.1 Event bus and session store · M · low risk
  1. `src/lib/session/bus.ts`: a small typed emitter with `publish(event)` and `subscribe(type, handler)`. In development, validate each event with the `SessionEvent` schema.
  2. `src/lib/session/store.ts`: append every event to IndexedDB with `idb-keyval` under `STORAGE_KEYS.session(id)`, and reload it on page load.
  3. A development-only `EventLog` panel that lists events as they arrive.
  4. Unit test: events come back in the order they were published, after a reload.
- R1.2 Voice spike · L · high risk
  1. First read how Master Leeter keeps its interviewer silent (its ADR-001 and the `verify:token` script). This ticket must choose option A or B from the doability review.
  2. `/api/voice/token`: on the server, create `new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1alpha" } })`, then call `ai.authTokens.create({ config: { uses: 1, expireTime, newSessionExpireTime, liveConnectConstraints } })`. Return only the token.
  3. In the browser, connect with `ai.live.connect` using that token: audio replies, with input and output transcription turned on.
  4. Option B: never send mic audio to this session. Send each tutor turn as text with `session.sendClientContent({ turns, turnComplete: true })`. Add `/api/transcribe`: the browser records each utterance (a voice-activity library such as `@ricky0123/vad-web`) and the route sends the clip to a Gemini text model for a transcript.
  5. Play the 24 kHz audio output through an AudioWorklet queue that can be cleared instantly (needed for barge-in later). Mic input to the Live API is 16 kHz.
  6. Put model names in `GEMINI_LIVE_MODEL` and `GEMINI_TEXT_MODEL`.
  7. Test: talk for 5 minutes; the tutor speaks only when the button is pressed.
- P1.1 Line grammar and fixtures · M · low risk
  1. Write `src/lib/checker/calculus/README.md` listing accepted forms: assignment lines (`u = …`, `dv = … dx`, `du = …`, `v = …`, several on one line separated by commas), lines starting with `=`, a final answer line; `e^{…}` and `\exp`, `\ln`, `\sin`, `\cos`, `\frac`, implicit multiplication.
  2. Expand the fixtures to at least 20: about 8 correct steps (including a valid but unhelpful choice such as u = e^(2x)), at least one error per reason code, and 3 unsupported inputs.
  3. Ask Megabean to run 5 lines through Mathpix and add the exact LaTeX it returns as fixtures.
- P1.2 Numeric equivalence · M · low risk (checked)
  1. This pattern was checked against the installed Compute Engine 0.173: `const ce = new ComputeEngine()`, `ce.parse(latex)`, a derivative with `ce.box(["D", expr.json, "x"]).evaluate()`, then `ce.assign("x", value)` and `.N().re` to get a number.
  2. Pick 8 random points in \[−2, 3\]; use only positive points when `\ln` appears. Skip points where either side is undefined, and require at least 5 valid points.
  3. Compare with a relative tolerance of 1e-6.
  4. Unit tests: equal forms (½x e^(2x) and x e^(2x)/2), a flipped sign, ln x, sin and cos.
  5. If common student forms won't parse, list them; a SymPy service is the fallback, but only if the tests fail.
- M1.1 Ink canvas · M · low risk
  1. `src/components/pad/InkCanvas.tsx` (`"use client"`): an SVG the width of the pad, with ruled lines every 96 px.
  2. On `pointerdown`, `pointermove` and `pointerup`, collect points as \[x, y, pressure\]; draw each stroke with `getStroke()` from perfect-freehand.
  3. When a stroke ends, assign it to the line that contains the middle of its bounding box.
  4. Palm rejection: once a pointer with `pointerType === "pen"` is seen, ignore `touch` pointers.
  5. Undo removes the last stroke. Save strokes into `Line.strokes`.
- M1.2 Recognition spike · M · medium risk
  1. `/api/ink/token`: the server asks Mathpix's app-token endpoint for a short-lived token (and a strokes session ID) using the app key, and returns them to the browser. Check the current request fields in Mathpix's docs.
  2. The browser sends one line's strokes to `v3/strokes` as x and y arrays per stroke, with the app token, and reads back LaTeX and confidence.
  3. Record the time per line for 10 lines, and list common misreads for Pritom.
- F1.1 Ingest · S · low risk
  1. `/api/ingest` (POST, multipart form): for each PDF, `extractText(new Uint8Array(buffer))` from unpdf returns one string per page; keep the page number with each.
  2. For each link, `fetch` with a 5-second timeout. Read: it loads and has text. Couldn't read: an error code, a login or paywall page, or a timeout, with the reason. Partly read: some pages had no text (for example, scanned).
  3. Return `ExtractedPage[]` and `Source[]`.
- F1.2 Map builder · L · medium risk
  1. `/api/map`: one `ai.models.generateContent` call with all pages, each prefixed `[sourceId:page]`, plus `responseMimeType: "application/json"` and a schema matching `Course`.
  2. The prompt asks for units and topics in syllabus order, a source and page for every topic and skill, and no topics the sources don't support.
  3. Validate with the Zod `Course` schema. Drop citations that point to pages that don't exist; mark uncited topics `coveredByMaterials: false`. Retry once if validation fails.
  4. For built topics, replace the generated skills with the authored `skills.json` so IDs match.
  5. Save the sample packet's result as a labelled cache for the demo.

### Merge after Wave 1

Nothing in this wave depends on another lane's work. So merge the lanes that touch the fewest shared files first, and the one that touches the most shared files last, so it only rebases once.

**Order:**

1. **Pritom (P1.1, P1.2):** only the checker folder and fixtures.
2. **Megabean (M1.1, M1.2):** pad components and the ink token route.
3. **Firdosi (F1.1, F1.2):** ingest and map routes.
4. **Rahat (R1.1, R1.2):** the event bus touches `src/lib/contracts/session.ts`, which every lane uses next wave.

**Watch out for:**

- **Freeze the shared data types.** After merging, hold a 15-minute review of `src/lib/contracts`. From then on, changes only add things (new optional fields or event types) unless all four agree.
- **Next.js 16 rules.** With Cache Components on, `export const dynamic` isn't allowed in routes. Check `node_modules/next/dist/docs` before writing routes, as `AGENTS.md` says.
- **Keys stay on the server.** Gemini and Mathpix keys are read only inside route handlers; the browser only ever gets short-lived tokens. Search the diff for `NEXT_PUBLIC_` and for key values before merging.
- **Notation must match.** Pritom's grammar has to accept what Megabean's recognizer outputs. After both merge, run 5 recognized lines through the checker's parser.

**After merging:** all checks pass, the data-type review is done, tag `wave-1`.

## Wave 2: Typed and handwriting loop

**Goal:** a student can write or type integration-by-parts steps, check each one, and get a hint by chat. This covers plan checkpoints 1 and 2.

| ID | Owner | Ticket | Depends on | Done when | Status |
| --- | --- | --- | --- | --- | --- |
| P2.1 | Pritom | Integration-by-parts checker: `classifyLine` and `checkIbpLine` with every reason code, built on numeric equivalence | P1.1, P1.2 | All 20+ fixtures give the expected result and reason code | In review |
| P2.2 | Pritom | Problem generator: templates (xⁿ e^{ax}, xⁿ sin, xⁿ cos, xⁿ ln x, ln x, definite), seeded randomness, every problem verified by the checker; Practice and Test modes | P2.1 | 50 generated problems all verify; none trivial or repeated | In review |
| M2.1 | Megabean | Typed pad rows: math keyboard input, check labels (word and icon), Check this step, editing a line clears later labels, pad events published | M1.1, R1.1; interface: `checkIbpLine` | Typed lines check against the stub; stale labels clear correctly | In review |
| M2.2 | Megabean | Handwritten rows: each line read after a 1-second pause, reading shown beside it, confirm or fix, Type instead | M2.1, M1.2 | 4 of 5 neat stylus lines read correctly first time; any misread fixed in one tap | In progress |
| R2.1 | Rahat | Chat tutor: gate wired to the event bus; tutor context and vetted hints produce a Gemini text reply; transcript panel; hint ladder | R1.1; interface: check results from pad and checker | Scripted session: wrong line gets one question at hint level 1; correct line gets a label only | In review |
| R2.2 | Rahat | Turn classifier for chat: intent and confidence per message, with 30 labelled messages as an eval | R2.1 | Eval accuracy recorded; target 27 of 30 | In progress |
| F2.1 | Firdosi | Course map screen: units, topics, citations and source statuses; drag to reorder, rename, mark Not on my exam | F1.2 | Reorder and rename survive a reload; the unreadable link and the uncovered topic both show | In review |
| F2.2 | Firdosi | Topic summary: about 250 words from the materials, a source on every sentence, unsourced sentences removed | F1.2 | Integration-by-parts summary cites a page on every sentence; a planted unsupported claim gets removed | In progress |

### How to build Wave 2

- P2.1 Integration-by-parts checker · L · medium risk
  1. `classifyLine`: use the P1.1 grammar to tell assignment lines (`u =`, `dv =`, `du =`, `v =`) from `=` lines and the final line.
  2. Keep an `IbpContext` across lines with u, dv, du and v as they appear.
  3. Each check differentiates and compares numerically: u times the dv part equals the integrand; du equals u'; v' equals the dv part; for the assembled line, (uv)' − v·u' equals the integrand. If the sign-flipped version matches instead, return `ibp_sign`.
  4. The hard part is the ∫ … dx inside a line. See how Compute Engine parses `\int … dx`; if it's awkward, split the LaTeX string at `\int` and `dx` yourself.
  5. Final line: F' equals the integrand, and `+ C` is present for indefinite integrals.
  6. If a line won't parse, return `unsupported_form`; never guess.
  7. Test: `tests/unit/ibp-checker.test.ts` runs every fixture.
- P2.2 Problem generator · M · low risk
  1. Templates in `src/lib/generator/ibp.ts`: xⁿ e^(ax), xⁿ sin(ax), xⁿ cos(ax), xⁿ ln x, ln x, and a definite ∫ from a to b of x e^x dx.
  2. A seeded random generator (for example mulberry32) picks n from {1, 2} and a from {±1, ±2, ±3}.
  3. Write each template's answer as a known closed form, then verify it: the derivative of the answer must equal the integrand. Discard any that fail.
  4. No repeats within a session. Test mode never sends the answer to the browser before submission.
- M2.1 Typed pad rows · L · medium risk
  1. `src/components/pad/Pad.tsx` (`"use client"`): a list of rows, each with a MathLive `<math-field>`, a label and a Check button. Load MathLive with `useEffect(() => { import("mathlive") }, [])` so it never runs on the server.
  2. Row state follows the `Line` schema. Editing a row raises its `revision` and clears the labels of every row below it.
  3. On Check: publish `check_requested`, call `checkIbpLine` (the stub until Pritom's P2.1 merges), then publish `verdict` with the revision. Ignore results for an older revision.
  4. Labels show a word and an icon: Not checked, Verified, Needs revision, Can't read.
  5. A `mode` prop (`"practice"` or `"test"`) hides the Check button and labels in a Test.
- M2.2 Handwritten rows · M · medium risk
  1. Combine the M1.1 canvas with the M2.1 rows: each ruled line gets a reading column.
  2. One second after the pen lifts on a line, send that line's strokes (M1.2) and show the LaTeX. Below 0.8 confidence, show "Is this right?"
  3. Tapping the reading opens a math field prefilled with it; an edited reading becomes `source: "typed"` and `confirmed: true`.
  4. A Type instead button switches the row to typing.
  5. Publish `pen_down` and `pen_up` for the gate.
- R2.1 Chat tutor · L · medium risk
  1. `src/components/tutor/TutorPanel.tsx`: transcript and chat box.
  2. Subscribe to bus events, keep a `GateState`, and call `decide()` for every trigger.
  3. When it says speak: `buildTutorTurn()` with the vetted hint for that reason code and level, then a new `/api/tutor` route calls a Gemini text model; show the reply in the transcript.
  4. Hint level resets when a new reason code appears.
  5. Run `leaksAnswer()` on every reply and log the result.
- R2.2 Turn classifier · M · low risk
  1. `/api/classify`: a Gemini text call with JSON output `{ intent, confidence }`, limited to the intent list in `gate.ts`.
  2. Chat messages always count as finished turns; voice end-of-speech arrives in Wave 3.
  3. Write 30 labelled messages in `tests/fixtures/utterances.json` (questions, thinking aloud, "just tell me", off-topic) and a script that prints accuracy.
- F2.1 Course map screen · M · low risk
  1. Show the builder's output, saved in IndexedDB under `STORAGE_KEYS.course`, instead of the static outline.
  2. A sources panel with each source's name, status and reason.
  3. Topic rows show citations as small chips ("notes p. 4") and label uncovered topics.
  4. Reorder topics within a unit with `@dnd-kit/sortable`; rename inline; a Not on my exam toggle. Save on every change.
- F2.2 Topic summary · M · medium risk
  1. New route `/api/summary`: send the pages cited for the topic; ask for JSON `[{ sentence, sourceId, page }]`, about 250 words in total.
  2. Drop any sentence whose citation doesn't exist, and any whose key terms don't appear on the cited page (a simple text check).
  3. Render math with KaTeX and show the citation chips.
  4. Test: ask about something not in the notes, and check that the sentence is dropped.

### Merge after Wave 2

Merge the lanes that provide something before the lanes that use it.

**Order:**

1. **Pritom (P2.1, P2.2):** the real checker replaces the stub with the same signature, so the pad and tutor get real results as soon as they rebase.
2. **Megabean (M2.1, M2.2):** the pad now calls the real checker.
3. **Firdosi (F2.1, F2.2):** independent; touches the course map page and the shared page frame.
4. **Rahat (R2.1, R2.2):** the tutor uses pad events and check results. Merging last means one rebase, and the checkpoint test runs on everything.

**Checkpoint test:** type the sample problem with a dropped minus sign. The line shows Needs revision with `ibp_sign`, and the tutor asks one question in chat. Fix it: the line shows Verified and the tutor says nothing. Repeat with a stylus.

**Watch out for:**

- **Checker signature.** `checkIbpLine(ctx, latex)` must keep its shape. If it has to change, Pritom updates every caller in the same pull request.
- **Stale results.** Results carry the line's revision number, and any result for an old revision is discarded. Test by editing a line while its check is still running.
- **MathLive only in the browser.** It must load inside a client component (`"use client"` plus a dynamic import). Importing it in a server file breaks the build.
- **Event names.** Pad events must match the `SessionEvent` types exactly, or the gate silently ignores them. Add a test that the pad emits `pen_down` and `pen_up`.
- **Shared layout files.** `components/ui/Shell.tsx` and `globals.css` belong to Firdosi. Others ask for changes rather than editing them.

**After merging:** the checkpoint test passes on `main`; tag `wave-2`.

## Wave 3: Voice tutor, lesson and Test content

**Goal:** the tutor speaks under the gate's rules, the lesson plays, and the Test has questions, scoring and screens.

| ID | Owner | Ticket | Depends on | Done when | Status |
| --- | --- | --- | --- | --- | --- |
| R3.1 | Rahat | Voice tutor: one Live session per Practice; replies only when the gate allows; audio stops when the student writes, types or talks; captions; mic status; Text mode fallback and one reconnect | R1.2, R2.1 | Real mic: no speech while writing; audio stops as soon as the student cuts in; Text mode works with the mic blocked | In progress |
| P3.1 | Pritom | Vetted hints: three levels for every integration-by-parts reason code, in English | P2.1 | Every reason code has 3 levels; no level 1 or 2 hint contains the answer | In review |
| P3.2 | Pritom | Test sets and scoring: 4-question sets including a "which method?" question; rubric items per skill, tied to check results; scoring function | P2.2 | 3 hand-marked sample answer sheets score the same as the function | In review |
| M3.1 | Megabean | Lesson player: 6 beats from `lesson.json` with colour-coded u and dv, the moving minus sign, captions, narration, pause, replay and step; the example is verified by the checker first | P2.1 | Full lesson plays; each beat has a skill ID and its own link | In review |
| M3.2 | Megabean | Pad hardening: tall expressions, insert a line, scratch margin, mouse users offered typing, phones open in typed mode; 30-line handwriting set from 3 writers | M2.2 | Handwriting results recorded; definite-integral limits stay on their own line | In progress |
| F3.1 | Firdosi | Outside links: real search limited to trusted open sites; each link opened once to confirm; title, site, type, length, one-line reason, date checked | F1.2 | 3 to 5 working links for integration by parts; none typed from model memory | In progress |
| F3.2 | Firdosi | Test screens: question flow reusing the pad, tutor off, reading review before submit, first and latest attempts saved | M2.2, R1.1; interface: scoring from P3.2 | A 4-question Test can be taken and submitted; review catches a planted misread | In progress |

### How to build Wave 3

- R3.1 Voice tutor · L · high risk
  1. Build on the option chosen in R1.2. Open one Live session when Practice starts.
  2. When `decide()` says speak, send the tutor turn as text; the voice model reads it out in its own words.
  3. Barge-in: on `pen_down`, typing, or the student starting to speak, clear the audio queue at once and publish `tutor_interrupted`. (If mic audio does go to the tutor session under option A, the Live API's default activity handling also cuts the reply off.)
  4. Captions from the output transcription. Mic status: Connecting, Listening, Speaking, Muted, Reconnecting, Text mode.
  5. Mic denied or connection lost: switch to Text mode. Reconnect once automatically, sending a short summary of the problem, confirmed lines and latest result.
  6. Student transcripts go through the same classifier and gate as chat messages.
- P3.1 Vetted hints · M · low risk
  1. For every reason code in `reason-codes.ts`, write three levels in `hints.en.json`: level 1 a question about the line, level 2 the rule, level 3 `SHOW_CORRECTED_STEP` (the app draws the corrected step; the tutor never says it).
  2. Add a unit test that runs `leaksAnswer` over levels 1 and 2 against the fixture answers.
- P3.2 Test sets and scoring · M · low risk
  1. `src/lib/generator/test-set.ts`: four questions (basic, two rounds, ln x, definite) plus one multiple-choice "which method?" question where u-substitution is right.
  2. Rubric per question: method, u and dv, du and v, the assembled sign, the remaining integral, + C or bounds. Each item is scored from checker results on the submitted lines.
  3. `scoreAttempt(lines, question)` returns `RubricItem[]`, each with its evidence.
  4. Hand-mark 3 answer sheets and compare them with the function.
- M3.1 Lesson player · L · medium risk
  1. `src/components/lesson/LessonPlayer.tsx` reads `lesson.json`. Each beat is a short list of expression states rendered with KaTeX, with u highlighted blue and dv orange.
  2. Animate between states with `motion`. In the assembly beat, the minus sign visibly moves across the equals sign.
  3. Write the narration for each beat by hand for the demo; AI-written scripts can come later. Use the browser's `speechSynthesis` for narration first, since it's free and instant, and show the same text as captions.
  4. Controls: play and pause, replay beat, back, speed. The beat ID goes in the address (`?beat=assemble`).
  5. Before playing, check the worked example with `numericallyEqual`.
- M3.2 Pad hardening · M · medium risk
  1. Strokes taller than a line (integral limits): assign them to the line holding most of their length, and let a line grow taller.
  2. An insert-line button between rows; a scratch margin (the right fifth of the pad) that's never read.
  3. After 3 corrections with a mouse, offer "Type instead?". Phones (coarse pointer and narrow screen) start in typed mode.
  4. Collect 30 lines from 3 writers; record first-try accuracy in `docs/handwriting-results.md`.
- F3.1 Outside links · M · medium risk
  1. `/api/links`: `ai.models.generateContent` with `tools: [{ googleSearch: {} }]`, asking for 5 resources on the topic from openstax.org, khanacademy.org, ocw.mit.edu, libretexts.org and tutorial.math.lamar.edu.
  2. Take addresses only from the grounding results (`groundingChunks[].web`), never from the model's text. They may be redirect links; follow the redirect and store the real address.
  3. Open each once (5-second timeout). Keep links that load and whose page title matches the topic; save the date checked.
  4. Save the integration-by-parts list into `src/content` for the demo.
- F3.2 Test screens · M · low risk
  1. `src/components/test/TestRunner.tsx`: one question at a time, reusing `Pad` with `mode="test"`.
  2. A review screen lists how each line was read; the student fixes misreads before submitting.
  3. On submit, call `scoreAttempt` (the stub until P3.2 merges) and save the attempt under `STORAGE_KEYS.attempts(topicId)`, as `first` if none exists, and always as `latest`.
  4. Publish `test_submitted`.

### Merge after Wave 3

**Order:**

1. **Pritom (P3.1, P3.2):** hints and scoring are used by the tutor and the Test screens.
2. **Megabean (M3.1, M3.2):** pad changes land before the Test screens that reuse the pad.
3. **Firdosi (F3.1, F3.2):** Test screens rebase onto the hardened pad and real scoring.
4. **Rahat (R3.1):** voice goes last, so it's tested against everything else.

**Checkpoint test:** play the plan's sample Practice session with a real microphone. The tutor stays silent while the student writes, asks one spoken question about the sign error, and stops when the student cuts in. Then take one Test from start to finish; it should score, though the result screen comes next wave.

**Watch out for:**

- **The microphone needs a secure page.** It works on `localhost` and `https` only. Test the deployed preview too, not just local.
- **Two audio sources.** Lesson narration and the live tutor must never play together. Stop narration when Practice opens.
- **Autoplay blocking.** Browsers block audio until the user clicks, so voice starts from the mic button, never automatically.
- **Token routes.** Rate-limit `/api/voice/token` and `/api/ink/token` before any public deploy, or anyone can spend your API quota.
- **No voice on Test pages.** Check that no voice session opens on Test pages. Rahat's R4.2 adds the full lock next wave.
- **Shared content folder.** Hints (Pritom) and lesson beats (Megabean) sit side by side in `src/content/calc2/integration-by-parts`. Edit only your own files; the content consistency test must pass.

**After merging:** the checkpoint test passes; tag `wave-3`.

## Wave 4: Complete Calc II topic

**Goal:** the full Calc II loop works end to end: map, lesson, voice Practice, Test, result, Replay and dashboard. This covers plan checkpoints 3 and 4.

| ID | Owner | Ticket | Depends on | Done when | Status |
| --- | --- | --- | --- | --- | --- |
| P4.1 | Pritom | Evaluator: a model writes the one-sentence fix from checked rubric results, pointing to the student's lines; it cannot change scores; each skill maps to its lesson beat | P3.2, M3.1 | On 5 sample attempts the sentence names the missed skill correctly, and scores are unchanged | In progress |
| P4.2 | Pritom | Evaluation harness and evidence (moved from Rahat's lane): 10 scripted student-bot sessions replayed through the gate and tutor, a leak check on every reply, all fixtures, and a plain-chatbot comparison; one-command report | P3.1, R3.1 | Target under 1 unwanted interruption per session; results table in `docs/evidence.md` | In progress |
| M4.1 | Megabean | Watch page: lesson, topic summary and outside links together; a link to each beat for Replay | M3.1, F2.2, F3.1 | The Replay link for `apply-sign` opens the assembly beat | In progress |
| M4.2 | Megabean | Accessibility: keyboard-only typed mode, screen reader announces each check result once, 44 px touch targets, reduced motion respected | M3.2 | A full Practice problem can be done with the keyboard only | In progress |
| F4.1 | Firdosi | Result screen: score, breakdown by skill, one-sentence fix, Replay that step, Try one problem, Retake | F3.2, P3.2, M3.1; interface: feedback from P4.1 | Each button lands in the right place for a planted sign error | In review |
| F4.2 | Firdosi | Dashboard and plan: coverage shown apart from performance, question count behind each score, Needs review under 80%, first and latest attempts, exam date and daily plan | F4.1, F2.1 | Shows 1 of 9 topics assessed, with no single readiness number | In review |
| R4.1 | Rahat | Practice flow: opening line, one stall offer per problem, recap when solved, practice-complete rule and recap card | R3.1, M2.2 | The plan's sample session runs end to end | In progress |
| R4.2 | Rahat | Grounding and Test lock: concept questions answered from the course materials with their source; Test mode closes the gate and disconnects voice | R3.1, F3.2 | "Why pick u = x?" is answered citing the notes; no audio is possible on Test pages | In progress |

### How to build Wave 4

- P4.1 Evaluator · M · medium risk
  1. `/api/evaluate`: send the rubric results and the student's lines. A Gemini text call returns JSON `{ sentence }` naming the missed skill and the line number. Scores pass through untouched.
  2. Map each skill to its lesson beat from `lesson.json` and return the Replay link.
  3. If the model call fails, use a template: "You lost points on {skill} in line {n}."
- P4.2 Evaluation harness and evidence · L · medium risk
  1. Student-bot: 10 scripted sessions written as event sequences (pen down and up, utterances, checks), replayed through the gate and tutor. Count tutor turns that happen while the student is busy.
  2. Run the leak check over every tutor reply.
  3. Plain-chatbot comparison: send the same 20 fixture lines to a general model with "Is this step correct?"; count missed errors and correct steps wrongly rejected.
  4. `npm run eval` prints one table; copy it into `docs/evidence.md`.
- M4.1 Watch page · S · low risk
  1. In `watch/page.tsx`, place `LessonPlayer`, `TopicSummary` (F2.2) and `OutsideLinks` (F3.1).
  2. Read `?beat=` from the address and start the player at that beat.
- M4.2 Accessibility · M · low risk
  1. Keyboard: Tab moves between rows; Enter checks a row; typed mode works without a pen.
  2. An `aria-live="polite"` region announces each check result once.
  3. 44 px touch targets and visible focus; with `prefers-reduced-motion`, the lesson shows end states instead of animating.
- F4.1 Result screen · M · low risk
  1. Score, a bar per skill from the `RubricItem`s, and the evaluator's sentence.
  2. Replay that step opens `watch?beat=…`; Try one problem opens Practice with a generated problem for the missed skill; Retake starts a new Test set.
- F4.2 Dashboard and plan · M · low risk
  1. Coverage: assessed required topics out of all required topics. Performance: the weighted average of assessed topics only, with the number of questions behind each score.
  2. Needs review below 80%; first and latest attempt side by side per topic.
  3. An exam date input produces a day-by-day list: prerequisites first, then by weight × (1 − score), with unstarted topics counted as 0.
- R4.1 Practice flow · M · low risk
  1. One opening line when a session starts.
  2. A 45-second stall timer that offers help once per problem.
  3. When the final line verifies, publish `problem_solved`; the tutor gives a one-sentence recap.
  4. Practice is complete after 2 problems with at most one hint each; show the recap card with lines fixed, skills and hints used.
- R4.2 Grounding and Test lock · M · medium risk
  1. For a question to the tutor, add the topic summary's sentences and citations to the tutor turn, and ask it to name the source.
  2. Test pages set the gate's mode to `test` and close the Live session.
  3. Tests: `decide()` stays silent in Test mode, and Test pages never request a voice token.

### Merge after Wave 4

**Order:**

1. **Pritom (P4.1, P4.2):** the evaluator feeds the result screen.
2. **Megabean (M4.1, M4.2):** beat links must exist before the Replay button points at them.
3. **Firdosi (F4.1, F4.2):** the result screen and dashboard use the evaluator and the beat links.
4. **Rahat (R4.1, R4.2):** Practice flow and the Test lock, checked against the finished Test screens.

**Checkpoint test:** run the Calc II part of the demo script from start to finish, timed: upload, map, lesson, voice Practice, Test, result, Replay, dashboard.

**Go/no-go for Wave 5:** all four decide together. Start Wave 5 only if the checkpoint passes twice in a row. If not, Wave 5 becomes fixing and polishing Calc II, and Algorithms stays a pitch slide.

**Watch out for:**

- **One link format for beats.** Agree on it before coding Replay, for example `/courses/calc2/integration-by-parts/watch?beat=assemble`.
- **Attempts.** A retake must never overwrite the first attempt. Both use `STORAGE_KEYS.attempts` with separate first and latest entries.
- **Scores never come from the model.** Read the evaluator code path: the model's text is display-only.
- **Demo data.** Clear browser storage between rehearsals, or old attempts show up on the dashboard.

**After merging:** the checkpoint passes; tag `wave-4`. This tag is your safe demo if the stretch work fails.

## Wave 5: Algorithms and languages (stretch)

**Goal:** heapsort Practice, plus Spanish and French. Everything in this wave sits behind feature flags (`NEXT_PUBLIC_FEATURE_DSA`, `NEXT_PUBLIC_FEATURE_LANGS`), so it can be switched off without touching the Calc II demo. Start only after a "go" at the end of Wave 4.

| ID | Owner | Ticket | Depends on | Done when | Status |
| --- | --- | --- | --- | --- | --- |
| P5.1 | Pritom | Heapsort checks: targeted tests (each confirmed against a known buggy version), random tests against a reference sort, growth from comparison counts, rule checks | Wave 4 go | Each targeted test fails only on its own buggy version | In review |
| P5.2 | Pritom | Spanish and French: translate hints and screen text; native speakers review; math notation untouched | P3.1 | Native speakers approve 5 hints in each language | In progress |
| M5.1 | Megabean | Code sandbox and editor: Pyodide in a web worker with a hard time limit; editor ported from Master Leeter; Run tests panel with plain-language failures | Wave 4 go | An infinite loop is stopped without freezing the tab | In review |
| M5.2 | Megabean | Heap tracer: a traced run drives the heap animation for the lesson and for "your heap vs. the correct heap" | M5.1, M3.1 | A planted child-index bug shows the first step where the heaps differ | In review |
| R5.1 | Rahat | Language switching: language instruction, reconnect with a summary if the reply comes back in the wrong language, captions in each language | R3.1; interface: translated hints from P5.2 | English → Spanish → French → English mid-problem with no lost work | In progress |
| R5.2 | Rahat | Voice hardening: token rate limits, session time caps, reconnect, a test over a phone hotspot to mimic venue wifi | R3.1 | A 10-minute session on a hotspot with no crash | In progress |
| F5.1 | Firdosi | Algorithms course pages: course map from the sample syllabus and heapsort topic pages | F2.1 | Map shows heapsort as the only built topic | In review |
| F5.2 | Firdosi | Warm-up and teach-back: a 2-question prerequisite check before integration by parts; a one-sentence teach-back before the Test | F4.1 | Both appear and both can be skipped | In review |

### How to build Wave 5

- P5.1 Heapsort checks · M · medium risk
  1. In Python, under `src/content/dsa/heapsort/`: a reference heapsort and 6 buggy versions, one per reason code.
  2. Targeted tests as plain asserts. Run every buggy version and confirm each fails only its own test.
  3. Random tests: 200 arrays, including empty, one item and duplicates, compared with `sorted()`.
  4. Growth: count comparisons through a wrapper at 1,000, 2,000 and 4,000 items. A ratio near 2.2 per doubling passes; near 4 means `too_slow`.
  5. Rule check: walk the code with Python's `ast` module to find `sorted` calls or a `heapq` import.
- P5.2 Spanish and French · S · low risk
  1. Translate `hints.en.json` into `hints.es.json` and `hints.fr.json`, leaving every LaTeX string unchanged.
  2. Move screen text into `src/lib/i18n/strings.ts` and translate it.
  3. Native speakers review 5 hints in each language.
- M5.1 Code sandbox and editor · L · medium risk
  1. Put the worker in `public/pyodide-worker.js` as a classic worker that loads Pyodide from its CDN with `importScripts`. Nothing gets bundled.
  2. Main thread: `new Worker("/pyodide-worker.js")`; send the code and tests. If no answer comes within 5 seconds, terminate the worker and start a new one (this stops infinite loops).
  3. Editor: port Master Leeter's Monaco setup (adding `@monaco-editor/react` in this pull request), or use a plain text area if time is short.
  4. Run tests panel: pass or fail per test, with the plain-language message for each failure.
- M5.2 Heap tracer · L · medium risk
  1. In Python, wrap the list so every comparison and swap is recorded, with the line number that made it. Run both the reference and the student's code this way.
  2. Draw the array and the tree (SVG) and step through the trace with the lesson player's controls.
  3. Your heap vs. the correct heap: find the first step where the two arrays differ, show both side by side, and highlight the student's line.
  4. If time is short, build only the side-by-side view and skip the lesson animation.
- R5.1 Language switching · M · medium risk
  1. The language switch updates the tutor context; the next turn says which language to reply in.
  2. If the reply's transcription is in the wrong language, reconnect the Live session with the R3.1 summary.
  3. Captions in each language. Hints come from `hints.{language}.json`, falling back to English.
- R5.2 Voice hardening · M · low risk
  1. Rate-limit both token routes per browser session with a simple in-memory counter.
  2. Cap session length with the token's `expireTime`, for example 15 minutes.
  3. Reconnect automatically once, with a short delay.
  4. Test a 10-minute session over a phone hotspot.
- F5.1 Algorithms course pages · S · low risk
  1. Run the map builder on the Algorithms syllabus; mark heapsort as built.
  2. The Practice page already switches to the editor for `subject === "algorithms"`; connect it to M5.1's editor.
  3. Hide everything behind `NEXT_PUBLIC_FEATURE_DSA`.
- F5.2 Warm-up and teach-back · M · low risk
  1. Warm-up: 2 multiple-choice questions on derivatives and u-substitution before Practice. A low score suggests reviewing those first, but can be skipped.
  2. Teach-back: one text box before the Test, "Why does integration by parts work?". Saved, never scored.

### Merge after Wave 5

**Order:**

1. **Pritom (P5.1, P5.2):** tests and translations are data the other lanes read.
2. **Megabean (M5.1, M5.2):** the sandbox and tracer run Pritom's tests.
3. **Firdosi (F5.1, F5.2):** the Algorithms pages host Megabean's editor.
4. **Rahat (R5.1, R5.2):** language switching uses the translations; voice hardening goes last.

**Checkpoint test:** with flags on, run heapsort with a planted bug and see the failing test and where the heaps differ; switch languages mid-problem. With flags off, the Wave 4 demo still works unchanged.

**Watch out for:**

- **Flags off by default on `main`.** Turn them on only after the checkpoint passes. Cutting a feature means flipping a flag, not reverting code.
- **Pyodide loads from its CDN when needed.** Never bundle it. Check the Next 16 docs for loading web workers with Turbopack.
- **Student code stays in the worker.** Nothing a student writes reaches a server route.
- **Translated math.** Translated hints must keep the math exactly as in English; compare the math parts line by line.
- **Bundle size.** The editor and Pyodide load only on Algorithms pages. Check the build output.

**After merging:** the checkpoint passes with flags on and off; tag `wave-5`.

## Wave 6: Integration, freeze and release

**Goal:** wire the last stretch piece, freeze, and ship a demo that works twice in a row on the real devices. This wave runs partly in order: the code tutor first, then the freeze, then the release and recording. Keep the last 90 minutes before the deadline for tests, recording, upload and opening links in a fresh browser.

| ID | Owner | Ticket | Depends on | Done when | Status |
| --- | --- | --- | --- | --- | --- |
| R6.1 | Rahat | Code tutor: typing counts as busy; a failing test's reason code goes to the gate; heapsort hints | R4.1, P5.1, M5.1, M5.2 | The tutor asks about the missing right child after a failing test. If not passing by the freeze, the flag stays off | In progress |
| R6.2 | Rahat | Release: freeze, final merge, tag `v1.0`, deploy, full run on the demo laptop and tablet in a fresh browser | All other Wave 6 code | The demo script passes twice on the deployed site | In progress |
| P6.1 | Pritom | Evidence and README: evaluation results, reused components disclosed, limits, setup steps | P4.2, P5.1 | README reviewed by one teammate | In progress |
| M6.1 | Megabean | Demo setup and backup recording: devices ready; a clearly labelled recording of an earlier successful run | R6.2 (can rehearse on the `wave-4` tag first) | Recording plays with captions; devices charged and tested on the venue network | Not started |
| F6.1 | Firdosi | Pitch and submission: deck updated to match what actually works; 3 rehearsals of the demo script; submission checklist | Wave 5 merge | Final links open in a fresh browser with the organizers' permissions | Not started |

### How to build Wave 6

- R6.1 Code tutor · M · medium risk
  1. Treat typing in the editor as `studentBusy` in the gate.
  2. On Run tests, turn the first failing test's reason code into a `verdict` event, so the same gate and hint ladder apply.
  3. Add heapsort hints in `src/content/dsa/heapsort/hints.en.json`; Pritom reviews them.
  4. If the checkpoint doesn't pass before the freeze, leave the flag off.
- R6.2 Release · M · low risk
  1. Announce the freeze, then merge in the final plan's order and tag `v1.0`.
  2. Deploy (for example to Vercel) with `GEMINI_API_KEY`, `MATHPIX_APP_ID`, `MATHPIX_APP_KEY` and the model-name variables set on the host.
  3. Run the demo script twice on the deployed site, on the demo laptop and tablet, in a fresh browser profile.
- P6.1 Evidence and README · S · low risk
  1. Copy the results from `docs/evidence.md` into the README.
  2. List every reused part of Master Leeter and Office Hours Live, and the known limits.
  3. Check the setup steps work on a clean Windows machine.
- M6.1 Demo setup and recording · S · low risk
  1. Charge the devices; test on the venue wifi and on a phone hotspot.
  2. Screen-record one full successful run with captions; label both the file and the video "Recording".
- F6.1 Pitch and submission · M · low risk
  1. Update the deck so it shows only what actually works.
  2. Rehearse the 4.5-minute script 3 times with a timer.
  3. Submission checklist: links open in a fresh browser with the organizers' permissions; deadline, format and repository rules checked.

### Final merge plan

**Order:**

1. **Rahat (R6.1)** before the freeze. If it isn't passing, merge it with its flag off.
2. **Freeze.** From here on, only fix pull requests, merged by Rahat in order of severity: a broken demo step first, cosmetic issues last.
3. **Pritom (P6.1) and Firdosi (F6.1):** documentation and pitch only, no code, so they can merge at any time.
4. **Rahat (R6.2):** tag `v1.0` and deploy.
5. **Megabean (M6.1):** record the backup on the tagged deploy.

**Watch out for:**

- **No new features after the freeze,** however small. A "quick" change is how demos break.
- **Build from clean.** Run `npm ci` on a Windows machine and on the deploy host, not just on the machine that already works.
- **Deploy settings.** Environment variables set on the host, no keys in the repo, API quotas checked for the judging window.
- **Reset demo data** in the browser before judging.
- **Fallback.** Keep the `wave-4` tag deployable as a backup if anything after it breaks.
- **Honest backup video.** If live voice fails on stage, switch to chat on the same pad. Show the recording only if it is clearly labelled as a recording.

## Merge rules for every wave

Every wave ends with one planned merge into `main`, run by Rahat (backup: Firdosi), in the order given for that wave. Everyone keeps the Status dropdowns in their wave table current.

### Branches and pull requests

- Work on ticket branches named `<name>/<ticket-id>-<short-name>`, started from the last wave tag.
- At the end of a wave, combine your tickets into one lane branch, `wave-N/<name>`, and open one pull request into `main`.
- `main` doesn't change during a wave, except for an emergency fix all four agree on, so nobody chases it mid-wave.
- Before opening the pull request, rebase onto the current `main` (after the lanes ahead of you have merged). Then run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`.
- The reviewer comes from the lane that uses your work. For example, Rahat reviews Megabean's pad events.
- Merge with a merge commit, not a squash. Then one lane can be undone with `git revert -m 1 <merge commit>` if it breaks the checkpoint.
- A lane that isn't ready doesn't merge. Its unfinished tickets move to the next wave, and the other three lanes don't wait.

### Shared files and owners

| File or folder | Owner | Rule for everyone else |
| --- | --- | --- |
| `package.json`, `package-lock.json` | Rahat | Add packages in your own pull request. Never hand-edit a lock file conflict: take `main`'s lock file, run `npm install`, commit the result |
| `src/lib/contracts` | Rahat | After Wave 1, only add optional fields or new event types. A breaking change needs all four to agree and merges first in its wave |
| `next.config.ts`, `.env.example` | Rahat | Ask before changing; `.env.example` only ever gains lines |
| `components/ui`, `globals.css`, `layout.tsx` | Firdosi | Ask for changes instead of editing |
| Skill, mistake and hint files in `src/content` | Pritom | Skill IDs never change once used; add new ones instead |
| `lesson.json` files | Megabean | Beat IDs never change once used, because Replay links depend on them |
| `course.json` files and the sample packet | Firdosi | Ask for changes instead of editing |
| Any `page.tsx` | The lane that owns that page | Other lanes deliver components; the page owner places them |

### Common conflicts and how to fix them

- **Lock file conflict:** take `main`'s version, run `npm install`, commit.
- **Two lanes editing one page:** keep page files thin. They only place components; logic lives in components owned by one lane.
- **A changed data type:** whoever changes it updates every caller in the same pull request.
- **Every line shows as changed:** a line-ending problem. The Wave 0 `.gitattributes` prevents it; if it appears anyway, run `git add --renormalize .`.
- **Generated files:** never commit `.next/`, `node_modules/`, `next-env.d.ts` or `.env.local`. They're already in `.gitignore`.

### After every merge

1. Run all checks on `main`.
2. Run the wave's checkpoint test on a real device.
3. Tag `wave-N`.
4. Hold a 10-minute team sync: what slipped, what moves to the next wave, and any data-type changes needed.
