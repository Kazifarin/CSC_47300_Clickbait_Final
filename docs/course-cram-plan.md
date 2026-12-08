# Course Cram: Product and Hackathon Plan

Dec 5, 2026 · Rahat Hossain

> Snapshot of the live plan (with diagrams): https://claude.ai/artifact/FK4wcKWir6PWSYcjyS2TQB

## Summary

Course Cram is worth building, but only if one rule from Office Hours Live survives: **a math checker decides what is correct, and the AI explains it.** Everything else in the idea — course maps, animations, a handwriting tutor, exams, a readiness score — gets credibility from that rule. Without it, Course Cram is a chatbot that can sound confident while grading wrong.

**Sharpened pitch:** "Upload your class. Course Cram shows you what to study first, teaches it with your class's own examples, coaches you while you write, then proves you can do it alone."

**The verdict on each part:**

- **Strong as written:** the Watch → Practice → Test loop, the rule that practice mistakes never count, coverage shown apart from performance, and honest "I couldn't read this" messages.
- **Needs a different build than described:** animations should come from authored templates the AI fills in, not free generation. Handwriting should be read one ruled line at a time, with the student confirming each line.
- **Too big for a hackathon:** any course, any subject, any upload. The demo should be one course (Calc II), one fully built topic (integration by parts), and an honest map of the rest. A 60-second heapsort Practice demo from Algorithms and Data Structures shows a second, very different checker.
- **Missing and worth adding:** a shared skill list that links every lesson step, tutor check and exam rubric item. That link is what makes "Replay that step" possible. Also an exam date, prerequisite checks and an academic-integrity guard.

**What the demo proves:** in about 4 minutes, one upload becomes a course map, then one topic goes from visual lesson to handwritten, spoken practice to an independent exam. The exam result sends the student back to the exact lesson step they missed.

Calc II is a good choice because answers can be checked mechanically. To check an antiderivative, differentiate it and compare it with the integrand. That keeps the "checker decides" rule intact for calculus, not just for algebra.

## What carries over from Office Hours Live and Master Leeter

Course Cram already has its two hardest parts designed. Office Hours Live supplies the checker-first tutoring loop. [Master Leeter](https://github.com/ATMmonitor667/Master_Leeter) supplies the rules for when a voice agent may speak.

| Piece | Source | How it changes in Course Cram |
| --- | --- | --- |
| Checker owns the verdict; tutor only explains | Office Hours Live | Algebra checker becomes a calculus checker that verifies by differentiating |
| Numbered step rows, edits mark later rows stale | Office Hours Live | Rows become ruled lines on a handwriting pad |
| Generated practice built from a known answer | Office Hours Live | Same method makes fresh Test questions for each skill |
| English, Spanish and French to start; notation never translated | Office Hours Live | Unchanged; also applies to lesson captions |
| "Quiet science notebook" visual style and palette | Office Hours Live | Unchanged; the pad is the hero screen |
| Response Gate: the app decides "speak or stay silent" | Master Leeter | Gate rules rewritten for tutoring, not interviewing |
| Gemini Live with auto-responses off, short-lived browser credentials | Master Leeter | Reused as is |
| Turn classifier, observer and evaluator as separate model roles | Master Leeter | Observer reads pad lines instead of code; evaluator scores the Test |
| "The live interviewer never grades" | Master Leeter | Becomes "the tutor never grades, and is off during the Test" |
| Append-only event log as evidence | Master Leeter | Powers the score report, "what changed" between attempts, and replay links |
| Bot simulator and interruption eval | Master Leeter | Becomes a student-bot that tests unwanted interruptions on the pad |

Two Master Leeter rules must be dropped. "No problem text on screen" made sense for an oral interview; a student needs to see the problem. And an interviewer holds help back, while a tutor gives a hint ladder.

One Master Leeter shortcut must not come back: on its `simplified` branch, an AI predicts test results instead of running code. Course Cram should never let a model guess whether math is right.

## Idea review: keep, change, cut, add

Most of the idea holds up. The changes are about how each part is built, and about cutting scope to one topic that works end to end.

### Keep

- **Watch → Practice → Test.** It matches a well-tested teaching order: worked example, guided practice, then independent recall.
- **Practice mistakes don't count.** Students will think out loud only if being wrong is safe.
- **Sources shown on every topic, and honest gaps.** "Your materials don't cover this" builds more trust than a confident guess.
- **Coverage shown apart from performance.** 90% on one of twelve topics is not 90% ready.
- **First attempt kept beside the retake.** Showing progress is the point.
- **The feedback sentence.** "You chose the right technique but lost the minus sign" is the product's best line. Build everything so that sentence can be true.

### Change

| Original idea | Problem | Change to |
| --- | --- | --- |
| AI creates a short visual lesson | Free-form animation from a model breaks often and can't be checked | Authored animation templates per skill. The AI writes a script (example, colours, narration) that fills the template. The checker verifies the example first |
| App reads the line at a pause | A whole-page image every pause is slow, costly and error-prone | Ruled pad: one line is one step. Each line is recognized on its own, shown back as typed math, and confirmed by the student |
| Tutor asks a question when the student pauses | Pauses are often thinking time; interrupting them hurts | Pause alone never triggers speech. The tutor speaks on Check this step, a direct question, or a long stall, and offers once |
| Credit for correct reasoning where the rubric supports it | A model judging "reasoning" is the same trust problem | Partial credit only for rubric items the checker verified, such as correct u and dv, correct du and v, and correct sign |
| Fresh questions in the style of the problem sets | Generated questions can be unsolvable or off-skill | Templates per skill with a known answer, verified before display. Problem sets set the style and difficulty, not the numbers |
| Course-readiness score | One 4-question exam per topic is a noisy measure | Call it "tested readiness", show how many questions each topic is based on, and label topics under a threshold "needs review" |
| Accessible textbook links | Most textbooks are paywalled, and fetching pages is unreliable | Accept PDFs and openly licensed books. For any link, report "read" or "couldn't read" with the reason |

### Cut for the hackathon

- Accounts, saved history and multiple courses. One session, one course.
- Any subject beyond Calc II and the heapsort Practice topic. Name physics as next.
- Scanned photos and camera uploads. Text PDFs first; OCR later.
- Full video generation and avatar teachers.
- Every topic fully built. One topic is built end to end; the others show their map entry, sources and "lesson coming soon".
- Lesson narration in every language. Translated captions are enough; the live tutor carries spoken Spanish and French.

### Add

- **A skill list per topic.** Each topic breaks into named skills, such as "choose u and dv", "find v from dv" and "apply the sign". Lesson steps, checks and rubric items all carry skill IDs. That is how a missed exam item links back to the right lesson moment and practice problem.
- **Exam date and a daily plan.** The student enters the exam date. The plan orders topics by weight, weakness and prerequisites, and fits them into the days left.
- **Prerequisite check.** Integration by parts depends on derivatives and u-substitution. A 2-question warm-up catches a weak prerequisite before the student blames the new topic.
- **Academic-integrity guard.** If an uploaded problem matches a graded assignment, the tutor coaches on a similar problem instead of solving that one.
- **Teach-back.** Before the Test, the student explains in one sentence why the method works. This is cheap to build and good for learning.
- **Hint ladder.** Question first, then the rule, then one corrected step. Never the full solution in Practice.
- **Spaced retake.** A topic passed today is checked again two days later with one fresh question.

## The product, stage by stage

A student moves through five screens: course map, Watch, Practice, Test and study plan. A Test result always ends in one next action, which loops back to the exact lesson step or practice skill that was missed.

*Diagram (student loop · 5 stages, 2 ways back from the Test): see the [live plan](https://claude.ai/artifact/FK4wcKWir6PWSYcjyS2TQB).*

The Test is the only scored stage. Its result points back to a lesson beat or a practice skill, and the study plan picks the next topic.

### 1. Upload your class → course map

**Inputs and what each is used for:**

| Material | Used for | Example |
| --- | --- | --- |
| Syllabus | Unit order, exam dates, which chapters each exam covers, grade weights | "Exam 2: Ch. 3, Techniques of Integration" |
| Slides and notes | Explanations, the instructor's notation, worked examples for lessons | The instructor writes LIATE for choosing u |
| Problem sets | Question style and difficulty for Practice and Test | Indefinite, definite, and "choose a method" questions |
| Open textbook links | Backup explanations and examples | [OpenStax Calculus Volume 2, section 3.1](https://openstax.org/books/calculus-volume-2/pages/3-1-integration-by-parts) |

**How the map is built:**

1. Extract text with page numbers. Text PDFs and slide exports only for now.
2. One long-context model call returns units, then topics, then skills. Every topic carries citations: file and page.
3. A validator rejects any topic or skill with no citation. Those show as "Not found in your materials" rather than disappearing.
4. Each source shows a status: Read, Partly read (for example, scanned pages skipped) or Couldn't read (login wall, paywall, broken link), with the reason.
5. If the syllabus has weights or exam coverage, the app shows them and asks the student to confirm.
6. The student can drag to reorder, rename, merge, delete or mark a topic "Not on my exam".

For Calc II, the map would read: Integration Techniques (integration by parts, trigonometric integrals, trigonometric substitution, partial fractions) → Applications of Integration → Sequences and Series.

### 2. Watch: see the reasoning

A lesson is 4 to 6 short beats in a lesson player, not a video. Each beat highlights part of a worked example, with narration and captions. The student can pause, replay a beat, step back or change speed.

For integration by parts, the beats are:

1. Where the formula comes from: the product rule, (uv)' = u'v + uv', integrated and rearranged. The minus sign visibly moves across the equals sign.
2. Choosing u and dv. u is coloured blue (it gets differentiated); dv is coloured orange (it gets integrated).
3. Finding du and v. The blue and orange parts transform in place.
4. Assembling uv − ∫ v du. The colours carry through, and the minus sign pulses.
5. Finishing the easier integral and adding + C.
6. A check: differentiate the answer and get the original integrand back.

Every beat has a skill ID. The worked example comes from the student's own notes when one is found, otherwise from a template. Either way, the checker verifies it before the lesson plays. The lesson ends with one quick "your turn" question.

**Each topic page has three parts:** the lesson player, a one-page summary, and a short list of outside links. The lesson stays an animated, narrated player built from templates; no video is generated.

**Topic summary.** About 250 words, written from the student's own materials, in their chosen language:

- The key idea in two sentences, and the formula.
- How to choose u, in the instructor's own words and notation when the notes have them.
- The two most common mistakes, taken from the topic's mistake list.
- One worked example, verified by the checker.
- A source on every sentence ("your notes, page 4"). Anything taken from an open textbook instead is labelled with that book. A sentence with no source is removed.

The summary can be printed or exported, and it is what the student rereads the night before the exam.

**Outside links.** Three to five per topic, each showing its title, site, type (article, video or practice set), video length, and one line on why it helps.

- Links come from a search with real results, such as Gemini's grounding with Google Search, limited to trusted open sites: OpenStax, LibreTexts, Khan Academy, MIT OpenCourseWare and Paul's Online Math Notes, for example.
- The model never types a URL from memory; made-up links are the most common failure here.
- Each link is opened once to confirm it loads and is about the topic, and shows the date it was checked.
- A link in the student's language is preferred when one exists, such as a Spanish-language version of a lesson. Otherwise the English link is labelled as English.
- For the hackathon, find and check the links for integration by parts ahead of time. Run the live search only as a demo of how other topics would get theirs.

### 3. Practice: write it out and talk it through

The student writes on a ruled pad with a mouse, stylus or finger. Each ruled line is one step. When the pen lifts and the line goes quiet, that line is recognized and shown as typed math beside it. The student can tap it to fix a symbol with a math keyboard, or type the line instead.

The student taps **Check this step**, or asks out loud. The checker gives a verdict on that line, and the tutor asks one targeted question about it. The tutor works by voice or by chat on the same transcript, in English, Spanish or French. Switching keeps all the work.

Practice starts with a sibling of the lesson example, then two or three generated problems that get harder. "Practice this mistake" builds a new problem for the skill the student just missed. Practice is complete after two problems solved with at most one hint each. The student can skip ahead to the Test anyway.

### 4. Test: prove it alone

The Test is 3 to 5 fresh questions, each mapped to skills. The tutor, chat and hints are off. For integration by parts, a set might be:

- ∫ x e^(2x) dx: the basic pattern
- ∫ x² sin x dx: two rounds of the method
- ∫ ln x dx: a non-obvious dv = dx
- ∫ from 0 to 1 of x e^x dx: a definite integral
- One "which method?" question where u-substitution is the right answer, not integration by parts

Before submitting, the student reviews how each line was read and fixes misreadings. A misread symbol never costs points.

Each question is scored against a rubric: method choice, u and dv, du and v, the assembled formula with its sign, the remaining integral, and the final answer with + C or bounds. The checker verifies each item. A separate model writes the feedback sentence and points to the student's lines, but it cannot change a score.

The result screen shows the score, a breakdown by skill, and one sentence on what to fix. It offers three buttons: **Replay that step** (opens the lesson beat for the missed skill), **Try one problem** (a new problem for that skill) and **Retake** (a fresh question set).

### 5. Study plan

Each topic shows one state: Not started, Watched, Practicing, Assessed or Needs review. A topic scored below 80% is marked Needs review.

The dashboard shows two separate measures:

- **Coverage:** required topics assessed, for example 3 of 9.
- **Tested performance:** the weighted average of assessed topics only, with the number of questions behind each score.

A single course-readiness number appears only when coverage is complete. Topic weights are equal unless the student confirms weights from the syllabus. After a retake, the latest score leads, the first attempt stays visible, and changed skills are marked.

With an exam date, the plan fills the days left. Prerequisites come first; then topics are ordered by weight × (1 − score), counting unstarted topics as 0.

## The live tutor: Master Leeter's model on a handwriting pad

The tutor works on events, not on watching the screen. The pad, the microphone and the checker each send small events. A Response Gate decides whether the tutor speaks. Turn detection alone never gives the tutor permission to talk, which is Master Leeter's core rule.

*Diagram (tutor event flow · 3 inputs, 1 gate, 2 outcomes): see the [live plan](https://claude.ai/artifact/FK4wcKWir6PWSYcjyS2TQB).*

Pad, voice and checker events all meet at the gate. Only the gate can let the voice agent speak, and it stays closed while the student writes or talks.

### Events the gate listens to

- **Pad:** pen down, line committed (typed math plus recognition confidence), line edited, Check this step, hint requested.
- **Voice:** speech started or stopped, and each finished transcript from Gemini Live's input transcription.
- **Checker:** a verdict for a line (valid, invalid, incomplete or unreadable) with a reason code.
- **Turn classifier:** labels each finished transcript as a question to the tutor, thinking aloud, self-correction, hint request or language change, with a confidence score.

### Gate rules

| Situation | Tutor does |
| --- | --- |
| Pen is down, or the student is speaking | Stays silent, always |
| Student taps Check this step | Speaks: the verdict plus one question about that line, in two sentences or fewer |
| Student asks the tutor a direct question and has finished speaking | Answers at the current hint level |
| Student is thinking aloud | Stays silent; the observer notes it |
| A line is wrong but the student keeps writing | Stays silent; nothing is flagged until they check |
| No pen and no speech for about 45 seconds, and an unchecked or wrong line exists | Offers once per problem: "Want me to look at line 3?" |
| Recognition confidence on a line is low | Shows what it read and asks the student to confirm before judging |
| Student changes language | Replies in the new language; the pad stays as it is |
| Student starts writing or talking while the tutor speaks | Tutor stops mid-sentence |
| Test mode | Gate fully closed; voice disconnected |

### Hint ladder

1. A question pointing at the line: "What sign goes in front of the second integral?"
2. The rule: "Integration by parts subtracts ∫ v du."
3. One corrected step, shown on the pad in a different colour.

The tutor never gives more than one step and never gives the final answer in Practice. Each request for help moves one level up the ladder.

### What the voice model receives

The voice model gets short text context, not page images: the problem, the confirmed lines, the checker's verdict and reason code, the allowed hint level and the reply language. It never gets drafts or every stroke. Gemini Live can take video frames, but sending them would add cost and new ways to misread the page.

### Model roles

| Role | Job | When it runs |
| --- | --- | --- |
| Realtime voice agent (Gemini Live) | Speaks short, permitted replies; transcribes the student | During Practice |
| Turn classifier | Labels intent and whether the turn is finished | After each finished transcript |
| Observer | Keeps a summary: current line, where the student is stuck, mistakes so far | Between turns |
| Evaluator | Writes the Test feedback from checker results and the event log | After the Test is submitted |
| Map builder | Turns course materials into units, topics, skills and citations | On upload |
| Lesson scripter | Fills a lesson template with an example, colours and narration | Once per topic |

None of these models decides whether math is correct. The checker does.

### Language

The first languages are English, Spanish and French, to help international and multilingual students. All three are on the Live API's [list of languages every audio model supports](https://firebase.google.com/docs/ai-logic/live-api/limits-and-specs): Spanish (US, es-US) and French (France, fr-FR). The same list includes Arabic, Hindi, Portuguese, Vietnamese, Korean and others, so adding a language mostly means translating the vetted hint text. The page is marked Preview, so check the list again before the event.

Math notation stays in standard symbols in every language. Ask native speakers which math terms students actually use, since many mix in English terms such as "integral". Test each voice on a real microphone before claiming it in the demo.

## Practice mode in detail

Practice is where the student writes and talks through problems while the tutor checks one step at a time. Nothing in Practice counts toward a score. The gate rules and hint ladder in the section above apply throughout; this section covers the screen, the pad, and each tutor turn.

### Screen layout

- **Top bar:** topic, problem number (for example 2 of 3), mic status and language switch (English | Español | Français). Mic status is one of: Connecting, Listening, Speaking, Muted, Reconnecting or Text mode.
- **Problem card:** the problem in typed math.
- **Toolbar:** Pen, Eraser, Undo, Type instead, Hint.
- **Ruled pad:** three columns per line: line number, the student's handwriting, then the typed reading with its check label.
- **Tutor panel:** captions and the chat box share one transcript. On desktop it takes about 35% of the width, beside the pad. On mobile the order is problem, pad, then a collapsible tutor panel.

### The scratchpad

1. **One line, one step.** Each stroke belongs to the line its middle falls on, so nothing needs selecting. Lines are about twice normal handwriting height, so integrals, fractions and exponents fit.
2. **Scratch margin.** A narrow right-hand margin holds side work. The checker ignores it.
3. **Reading a line.** About one second after the pen lifts, only that line's strokes go to the handwriting API. The typed reading appears beside the line.
4. **Confirming.** Low-confidence readings show "Is this right?". Tapping a reading opens a math keyboard to fix it. A line is never checked until its reading is confirmed, so a misread symbol is never marked as a math error.
5. **Type instead.** Any line can be typed instead of written. Phones open in typed mode.
6. **Checking.** A line is checked only on Check this step, or when the student asks aloud. The checker uses earlier lines as context: on a line using u, dv, du and v, it already knows them from the lines above.
7. **Labels.** Each line shows Not checked, Verified, Needs revision or Can't read, always as a word plus an icon, never colour alone.
8. **Editing.** Writing on or erasing a checked line clears its label and the labels of every line below it until they are checked again. Undo works one stroke at a time. Tapping between two lines inserts a new line.
9. **Devices.** Tablet and stylus is the main experience; palm touches are ignored once a pen is detected. Mouse works, and after a few corrections the app suggests typing instead.
10. **Stored per line:** line number, version, raw strokes, typed reading, source (ink or typed), confidence, confirmed or not, and the checker's result. Keeping strokes means a line can be re-read later and shown in the score report.

### Starting a session

1. Opening a problem starts a Practice session. The problem version is pinned, as Master Leeter pins scenario versions, so the log always matches what the student saw.
2. The topic pack loads: skills, a list of known mistakes with reason codes, vetted hint text for each, and links to lesson beats.
3. Voice starts only when the student taps the mic. The server issues a short-lived Gemini Live credential. The session is told its role, its reply language, and that it speaks only when the app sends it an instruction.
4. If mic access is denied, the panel switches to Text mode and everything else works.
5. The tutor says one opening line, such as "Which part will you call u?", and then stays quiet.

### One tutor turn, from tap to speech

*Diagram (one tutor turn · tap to speech, with the confirm and barge-in paths): see the [live plan](https://claude.ai/artifact/FK4wcKWir6PWSYcjyS2TQB).*

1. **Trigger.** The student taps Check this step on line 3, or asks "Is line 3 right?". The line shows "Checking" at once.
2. **Reading confirmed?** If not, the app asks the student to confirm it first. No check happens on an unconfirmed reading.
3. **Checker.** It returns a verdict, a reason code (for example `ibp_sign`) and a skill ID (for example `apply-sign`). The label appears on the line before the tutor says anything.
4. **Observer.** It updates the session summary: current line, mistakes so far, hints used.
5. **Gate.** It confirms the pen is up and the student is not speaking, picks the allowed hint level, and decides to speak.
6. **Context sent to the voice model,** as a short text turn:

```
problem: \int x e^{2x} dx
confirmed lines: 1) u = x, dv = e^{2x} dx  2) du = dx, v = (1/2)e^{2x}
target line 3: (1/2)x e^{2x} + \int (1/2)e^{2x} dx
verdict: needs revision   reason: ibp_sign   skill: apply-sign
hint level: 1   vetted hint: "Ask which sign goes in front of the integral."
language: English
instruction: Ask one question about line 3 in two sentences or fewer. Do not state the corrected line.
```

7. **Speech.** The tutor speaks; its transcription becomes captions; line 3 stays highlighted while it talks.
8. **Barge-in.** If the student starts writing or talking, audio stops at once and the turn is logged as interrupted.
9. **Log.** Every event, from the tap to the last caption, is appended to the session log.

A Verified line gets its label and no speech, so the tutor isn't talking after every correct step. The tutor speaks for a correct line only when asked, or when the whole problem is solved.

### What the tutor says in each case

| Student does or says | Tutor response |
| --- | --- |
| Taps Check on a wrong line | One question about that line, at the current hint level |
| Taps Check on a correct line | Verified label only; no speech |
| Asks a concept question ("Why pick u = x?") | Short answer from the topic pack and course materials, naming the source ("your notes, page 4") |
| Says "Just tell me the answer" | Declines kindly and offers the next hint level |
| Says "I think line 2 is wrong" | Treated as Check this step on line 2 |
| Narrates while writing ("so du is dx") | Silent; the observer notes it |
| Fixes a flagged line and checks it | Verified label plus a few words: "That's it." |
| Says "I don't get this" | Offers to replay the lesson beat for the current skill |
| Goes off topic | One-line redirect to the problem |
| Stalls about 45 seconds with an unchecked or wrong line | One offer per problem: "Want me to look at line 4?" |
| Solves the problem | One-sentence recap, then offers the next problem or the Test |

### Keeping the tutor's words safe

The app cannot inspect the tutor's sentence before it is spoken. The [Live API does not return structured output](https://firebase.google.com/docs/ai-logic/live-api/limits-and-specs), and its audio streams as it is made. Three measures take its place:

- **Vetted hint text.** Each reason code has hint text written in advance in each supported language. The voice model rephrases that text rather than inventing a hint.
- **A tight instruction per turn.** One question, two sentences, no corrected line, as in the context above.
- **A leak check after each turn.** The app compares the output transcript against the final answer and the corrected line. A leak is logged and counted in the eval, and those cases are used to fix the hint text.

### Voice and chat on one transcript

A typed chat message is handled exactly like a finished spoken transcript. In Text mode, the tutor replies in text. Captions are always on. The student can switch between voice and chat at any time without losing the pad or the transcript.

When the language changes, the app sends a language instruction. If the next reply is in the wrong language, it reconnects the voice session with a short summary of the problem, the confirmed lines and the latest verdict. Math notation never changes.

### Ending Practice

Practice is complete after two problems solved with at most one hint each. A recap card shows the lines fixed, the skills practised and the hints used, with three buttons: Next problem, Start Test and Replay lesson.

Practice mistakes never affect the score. They can only suggest what to review in the study plan.

### Sample session

| Time | Student | What the app sees | Tutor |
| --- | --- | --- | --- |
| 0:00 | Opens the problem | Session start | "Which part will you call u?" |
| 0:05 | Writes line 1, saying "u is x, dv is e to the 2x" | Pen down; thinking aloud | Silent |
| 0:20 | Taps Check on line 1 | Verified | Label only |
| 0:45 | Writes line 3 with a plus sign, taps Check | Needs revision, `ibp_sign` | "You've got u and v right. What sign goes in front of the integral on line 3?" |
| 0:52 | Asks "Is it minus?" | Question to tutor | "Change it and check." |
| 1:00 | Erases the plus, writes a minus, taps Check | Line 3 stale, then Verified | "That's it." |
| 1:30 | Pauses about 45 seconds on line 4 | Stall, line 4 unchecked | "Want a hint on the last integral?" |
| 2:10 | Finishes and checks the final answer | Final answer Verified | "Done. The minus sign comes from the product rule. Another problem, or the Test?" |

### When something fails

| Failure | What happens |
| --- | --- |
| Reading is low confidence | Student confirms or fixes the reading before checking |
| Mic blocked | Text mode; pad and checker unaffected |
| Voice connection drops | "Voice unavailable. Continue in text." One automatic reconnect with a context summary |
| Checker can't parse a line | "I can't check this form yet. Try rewriting or typing it." The tutor never guesses |
| Tutor leaks an answer | Logged by the leak check and counted in the eval |
| Slow response | The line shows Checking at once; the label never waits for speech |

### Targets to measure

These are goals to test against, not measured results yet.

- Tap to check label: under 1 second.
- Tap to the tutor's first spoken word: under 2.5 seconds.
- Unwanted interruptions: fewer than 1 per Practice session.
- Answer leaks at hint levels 1 and 2: none on the fixture set.

## Second subject: Algorithms and Data Structures

Algorithms and Data Structures is the second subject, and it proves the platform claim. Two subjects with very different checkers — differentiating for calculus, running code for algorithms — show that the same loop carries across STEM courses. For the hackathon it is one topic, heapsort, in Practice only.

### Why it fits

- **Correctness comes from running the code.** Tests decide whether the code works, not a model's opinion, which keeps the "checker decides" rule.
- **Lessons come from real runs.** A correct heapsort run with tracing turned on produces the array-and-tree animation directly. That scales better than hand-built calculus templates.
- **Master Leeter already has most of the parts:** an editor with a test panel, sandboxed code execution on its main branch, the speak-or-stay-silent gate, code snapshots that track structure, and an authored heaps scenario.

### Same loop, different parts

| Part | Calc II | Algorithms and Data Structures |
| --- | --- | --- |
| Workspace | Ruled handwriting pad | Code editor (Python first) |
| Student asks for a check | Check this step | Run tests |
| Checker | Differentiate and compare at random points | Run tests in a sandbox, check in-between states, measure growth |
| Mistake signal | Reason code from the checker | Which targeted test failed |
| Gate's "busy" signal | Pen down | Typing |
| Watch lesson | Authored template, AI-filled script | Animation from a traced run of a correct solution |
| Signature feature | Minus sign caught on line 3 | "Your heap vs. the correct heap" at the step they differ |
| Test | Fresh integrals, rubric per step | Fresh problems, hidden tests, rubric per skill |

### How the code checker works

1. **Targeted tests.** Each test is built so that failing it points to one mistake. For heapsort: wrong child index (2i instead of 2i+1), building the heap from the wrong starting index, stopping the sift-down after one swap, mishandling a node with only a left child, and an off-by-one in the shrinking heap boundary. Each failure maps to a reason code and a skill ID, exactly as in calculus.
2. **Random tests.** Hundreds of random arrays, including duplicates, empty and one-item lists, compared against a reference sort.
3. **In-between checks.** After the build phase, confirm every parent is at least as large as its children. Confirm the sort is in place.
4. **Measured speed.** Count comparisons at 1,000, 2,000 and 4,000 items. Growth close to n log n passes; growth close to n² is flagged. Speed is measured, never guessed by a model.
5. **Rule checks.** Reading the code's structure catches `sorted()` or `heapq` when the exercise forbids them.
6. **Sandbox.** Code runs in the browser with Pyodide (Python compiled to WebAssembly) inside a web worker with a time limit, or in Judge0 as in Master Leeter. Either way, untrusted code never runs on the app's server, a Master Leeter rule.

### Watch: lessons from real runs

The tracer records every comparison and swap of a correct solution. The lesson player draws the array and the heap as a tree side by side, highlights the two items being compared, and animates each swap. Narration and captions come from a short AI-written script, checked against the trace so it never describes a step that didn't happen. The topic summary and outside links work as in Calc II.

### Practice: the coding tutor

- The student writes code in the editor, thinking aloud or typing in chat.
- **Run tests** shows which tests passed and failed, with each failure in plain words ("A node with only a left child wasn't moved down").
- The tutor then asks one question about the first failure: "What happens in your sift-down when the right child doesn't exist?"
- **Your heap vs. the correct heap.** The tracer runs the student's code too. The app shows both heaps at the first step where they differ, with the line of code that made that step highlighted.
- The same gate rules apply. Typing counts as busy, so the tutor stays silent while the student types. The hint ladder ends at one corrected line of code, never the whole function.

### Test

Three fresh problems on the same skills, with hidden tests, the tutor off and no hints. The score comes from targeted tests passed per skill, plus speed and rule checks. The result names the missed skill and links to the matching lesson moment, as in Calc II.

### Where problems come from

Problems come from the student's own uploaded course materials, or are written by the team in a similar style. Don't copy LeetCode problems into the app: they belong to LeetCode. A student can paste a problem they are working on into their own session, but Course Cram does not host a LeetCode problem bank.

### Hackathon scope

- [ ] One topic: heapsort, Practice only, Python only
- [ ] 8 to 10 targeted tests plus random tests, with plain-language failure messages
- [ ] Trace-based heap animation, used both for the lesson and for "your heap vs. the correct heap"
- [ ] The same tutor, gate and transcript as Calc II, with typing as the busy signal
- [ ] An Algorithms and Data Structures course map from a sample syllabus, with heapsort as the only built topic

Start this only after checkpoint 3 (the complete Calc II topic) passes. It depends on reusing Master Leeter's editor, test panel and gate. If the challenge rules don't allow that reuse, describe this subject in the pitch and don't build it.

### Risks

| Risk | Mitigation |
| --- | --- |
| Pre-existing code not allowed | Drop the build; keep it as a pitch slide |
| Infinite loops or slow code freeze the tab | Web worker with a hard time limit |
| Tests don't separate mistakes cleanly | Write each targeted test against a known buggy version and confirm only that test fails |
| Speed measurement is noisy | Count comparisons, not seconds |
| Second subject thins the Calc II demo | Calc II gets about 3 minutes; this gets about 60 seconds |

## Architecture, data model and stack

Build one TypeScript web app with a small set of server routes and no database for the demo. The checker sits beside the voice path, never inside it: a checked line, not the audio stream, triggers feedback.

### Components

| Part | Runs in | Does | Suggested tools |
| --- | --- | --- | --- |
| Course map UI | Browser | Shows units, topics, skills, sources; drag to reorder | Next.js, React, dnd-kit |
| Lesson player | Browser | Plays beats: highlight, transform, narrate, caption | SVG + KaTeX + Framer Motion; browser or Gemini text-to-speech |
| Handwriting pad | Browser | Ruled lines, ink capture, per-line recognition, confirm or fix | Canvas pointer events, perfect-freehand, [Mathpix digital ink API](https://mathpix.com/digital-ink), MathLive for typed fixes |
| Voice client | Browser | Mic, captions, barge-in, language control | Gemini Live over WebSocket with a short-lived token (Master Leeter pattern) |
| Ingest route | Server | PDF and slide text with page numbers; link status | pdf.js or pdf-parse |
| Map builder route | Server | Materials → units, topics, skills, citations, validated | Gemini long-context call + Zod schema |
| Orchestrator and gate | Server | Turns events into speak or stay-silent decisions | Ported from Master Leeter |
| Checker | Server (or browser) | Verifies lines, sub-steps and answers | [Cortex Compute Engine](https://mathlive.io/compute-engine/) or a SymPy service |
| Generator | Server | Builds new problems per skill with known answers | Templates + checker |
| Evaluator | Server | Rubric results → feedback with line references | Text model, read-only on scores |

### How the checker handles calculus

The checker avoids symbolic integration, which is the hard part. It only differentiates, which is mechanical, and compares results numerically at about 8 random points.

- **Final antiderivative F for integrand f:** check that F' equals f.
- **u and dv:** check that u times the dv integrand equals f.
- **du:** check that du equals u'.
- **v:** check that v' equals the dv integrand.
- **The assembled step uv − ∫ v du:** check that (uv)' − v·u' equals f. A wrong sign fails this check, so the sign error gets its own reason code.
- **Definite integrals:** evaluate numerically and compare.
- **+ C:** a rubric item of its own, since derivatives ignore it.

The Compute Engine library parses LaTeX, differentiates and evaluates in JavaScript, so the checker can run in the browser like the Office Hours Live checker did. Keep a small SymPy service as the fallback if parsing proves unreliable during the first checkpoint.

### Data model

```
Course → Unit → Topic → Skill
Source { file, pages, status: read | partly-read | couldnt-read, reason }
Citation { topicOrSkill, source, page }
LessonBeat { topic, order, skillIds, script, narration }
Problem { template, params, answer, skillIds, mode: practice | test }
Line { problem, row, revision, strokes, latex, confidence, confirmed }
Verdict { line, revision, status, reasonCode, skillId }
RubricItem { question, skillId, points, verifiedBy: verdict }
Event { time, type, payload }   // append-only log
```

Skill IDs are the thread through everything. A missed rubric item names a skill. That skill names a lesson beat for Replay and a template for Try one problem.

### Storage and privacy

For the demo, keep the session in the browser (IndexedDB) and in server memory. Add Postgres with Master Leeter's append-only event log only when saved history matters. Don't store audio. Course materials stay private to the student who uploaded them, because slides and notes usually belong to the instructor.

## Feasibility: what can and cannot be built

Everything in the demo loop is buildable in a hackathon if it is limited to one topic. The two real risks are handwriting recognition and live voice on venue wifi; both need a typed or text fallback from day one.

| Feature | Buildable in the hackathon? | Main risk | Fallback |
| --- | --- | --- | --- |
| Course map from syllabus and notes | Yes | Model invents topics | Citation validator; "not found in your materials" |
| Reading textbook links | Partly | Paywalls, logins, page scripts | Show "couldn't read" with the reason; ask for a PDF |
| Lesson for integration by parts | Yes, as an authored template | Animation polish eats time | A plain stepper with highlights and captions |
| Lessons for every other topic | No | Each template takes hours | Map entry with sources and "lesson coming soon" |
| Handwriting recognition per line | Yes, with limits | Messy writing, mouse input, latency | Type or fix the line with a math keyboard on the same row |
| Calculus checker for this topic | Yes | Notation variants (e^(2x) vs exp) | Limit to supported forms; SymPy fallback |
| English voice tutor | Yes, ported from Master Leeter | Venue wifi, mic permissions | Chat on the same transcript |
| Spanish and French voice tutor | Likely; must be tested | Voice quality, math terms | Translated text replies and captions |
| Fresh Test questions | Yes, from templates | Off-skill or trivial questions | Fixed seed set, verified before the demo |
| Partial credit | Yes, from verified rubric items | Rubric too fine or too coarse | Fewer, clearer rubric items |
| Feedback sentence with replay link | Yes | Model overstates the mistake | It may only describe checker-verified items |
| Dashboard and study plan | Yes, simple | Looks empty with one topic | Shows real state: 1 of 9 assessed, which proves coverage is shown apart from performance |
| AI-generated animation from scratch | No | Unreliable and unchecked | Cut |
| Any course, any subject | No | Each subject needs its own checker | Build two subjects; name physics as next |
| Continuous screen vision | Not needed | Cost and misreads | Line events instead |

**Costs for the demo are small.** Mathpix digital-ink sessions are [free for the first 1,000](https://mathpix.com/docs/convert/billing), and a [$29 test credit](https://mathpix.com/pricing/api) covers image calls. Gemini Live limits depend on the project's usage tier, so check the team's key before the event.

**Mouse handwriting is hard.** Judges will likely try it with a trackpad. Demo with a tablet and stylus, and show the typed fallback on purpose so it reads as a feature, not a rescue.

## Hackathon scope and the judge demo

The demo is one course, one map and one complete topic: integration by parts, from lesson to handwritten practice to an independent Test. Everything else is visible but labelled as not built yet. A second subject, Algorithms and Data Structures, appears for about 60 seconds with heapsort Practice.

### Must ship

- [ ] Upload of a sample Calc II packet: syllabus, two pages of notes, one problem set and two links
- [ ] Course map with citations, one "couldn't read" link and one "not found in your materials" topic
- [ ] Reorder and rename on the map
- [ ] Integration-by-parts lesson: 6 beats with narration, captions, pause and replay
- [ ] Ruled pad with per-line recognition, confirm and typed fix
- [ ] Checker for every integration-by-parts sub-step, with a sign-error reason code
- [ ] Tutor by chat, with Check this step and the hint ladder
- [ ] English voice tutor with gate rules and barge-in
- [ ] Test: 4 generated questions, transcription review, rubric scoring
- [ ] Result screen: score, skills, one-sentence fix, Replay that step, Try one problem, Retake
- [ ] Dashboard: coverage apart from performance; first attempt beside the retake
- [ ] Works in a fresh browser tab with no account

### Ship if the core is stable

- [ ] Spanish and French voice, then a mid-session language switch
- [ ] Heapsort Practice in Algorithms and Data Structures, started only after checkpoint 3
- [ ] Exam date and daily plan
- [ ] Prerequisite warm-up
- [ ] Teach-back prompt before the Test

### Demo materials

Write an invented Calc II syllabus, notes and problem set. Don't use real student work, or an instructor's slides without permission. Add the [OpenStax integration by parts section](https://openstax.org/books/calculus-volume-2/pages/3-1-integration-by-parts), which is openly licensed, and one paywalled textbook link that the app should honestly fail to read.

### Demo script, about 4.5 minutes

| Time | On screen | Point made |
| --- | --- | --- |
| 0:00–0:25 | A student's tabs: syllabus, notes, problem set | "They have everything except a plan, and no way to know if they're ready" |
| 0:25–1:00 | Upload → Calc II map with sources; one link shown as unreadable | The map comes from their class, and the app says what it couldn't read |
| 1:00–1:25 | Two lesson beats: colour-coded u and dv, the minus sign moving | Visual reasoning without video generation |
| 1:25–2:25 | Pad: student drops the minus sign, taps Check; tutor asks about the sign aloud; student fixes it | Checker decides, tutor explains, voice and pad share one session |
| 2:25–3:00 | Test with tutor off; transcription review; result with one skill missed | Independent proof, partial credit for checked steps |
| 3:00–3:15 | Replay that step opens the exact beat; dashboard shows 1 of 9 topics assessed | The loop closes; coverage is never confused with readiness |
| 3:15–4:15 | Switch to Algorithms and Data Structures: heapsort, Run tests, one failure, tutor asks about the missing right child, your heap vs. the correct heap, fix, all tests pass | Same loop, a completely different checker |
| 4:15–4:30 | One sentence on next subjects | Each new subject brings its own checker; physics is next |

**Opening line:** "Students don't lack materials. They lack a plan and a way to know they're ready. Course Cram turns their own class into both."

If only 90 seconds are allowed, show the map, the sign mistake caught on the pad, and the Replay link from the result.

If live voice fails on stage, switch to chat on the same pad. Show a recording of an earlier voice run only if it is clearly labelled as a recording.

## Build plan: roles, checkpoints, stop rules

Build the typed loop first, then add handwriting, then voice. Each layer must pass its checkpoint before the next one starts. This plan assumes four people and a two-day event, as earlier CUNY challenges used; adjust at kickoff.

### Roles

| Person | Owns | First deliverable |
| --- | --- | --- |
| A | Ingest, map builder, course map UI, dashboard, Test screens, visual design | Sample packet → cited map on screen |
| B | Calc checker, problem generator, Test rubric, evaluator, fixtures; then heapsort targeted tests | 20 labelled integration-by-parts lines with correct verdicts |
| C | Handwriting pad, recognition, typed fix, lesson player; then the heap trace animation | Pad that turns one written line into confirmed typed math |
| D | Gate and orchestrator port, chat and voice tutor, event log | Check this step → one spoken question in English |

The live tutor is the hardest part, so whoever finishes their first deliverable earliest pairs with D on it. A takes over the README and demo recording after checkpoint 3.

### Checkpoints

1. **Typed loop.** Type integration-by-parts lines, check them, get a chat hint. Passes when a dropped minus sign is caught and a valid alternate step is accepted.
2. **Handwriting loop.** The same loop on the pad. Passes when 4 of 5 neatly written lines are read correctly with a stylus, and every misread can be fixed in one tap.
3. **Complete topic.** Lesson → Practice → Test → result → Replay that step. Passes when the replay opens the beat for the missed skill.
4. **Map and voice.** Upload builds the map, the dashboard updates from the Test, and the English voice tutor follows the gate rules.
5. **Freeze.** Spanish, French and extras only if 1 to 4 pass. Keep the last 90 minutes for tests, recording, upload, and opening links in a fresh browser.

### Stop rules

- Recognition unreliable at checkpoint 2: typed entry becomes the main input, and the pad is labelled beta.
- Voice unstable at checkpoint 4: demo the tutor in chat, and show voice only if it works on the venue network.
- Lesson animation behind schedule: ship the plain stepper with highlights and captions.
- Map builder slow or flaky: process the sample packet live, but keep a cached result ready, labelled as cached if used.
- No new features after the freeze. If heapsort Practice isn't passing its tests by then, cut it from the demo and keep it as a pitch slide.

### Before the event

- Confirm the rules on reusing Master Leeter and Office Hours Live code, and disclose any reuse in the README.
- Get API keys: Gemini (check the Live API tier) and Mathpix.
- Test Gemini Live in Spanish and French with native speakers on a real microphone.
- Write the invented sample packet and the 20 checker fixtures.

## Tests and evidence for judges

Show judges raw counts from labelled cases, not claims about learning. One session can show that a student fixed a mistake; it cannot prove they learned the topic.

### Fixture sets

| Set | Size | What it checks | Report |
| --- | --- | --- | --- |
| Checker lines | 20+ | Correct steps, sign errors, wrong v, wrong du, valid alternate choices of u, unsupported input | Errors caught; valid steps wrongly rejected |
| Generated questions | 50 | Each has a verified answer, matches its skill, is not trivial | Failures found |
| Map builder | 2 packets | Topics match the syllabus order; every topic cited; a planted uncovered topic is flagged | Missing or invented topics |
| Handwriting | 30 lines, 3 writers | Recognition with stylus and with mouse | Lines read right first time; taps to fix |
| Gate | 10 scripted sessions with a student-bot | Silence during writing and thinking aloud | Unwanted interruptions per session; target under 1 |
| Hint leakage | All Practice fixtures | No final answer in hint levels 1 and 2 | Leaks found |
| Plain-chatbot comparison | Same 20 lines | A general chatbot asked to check each line | First wrong step found; valid steps wrongly rejected |

### Failure tests

- Mic blocked, or the voice connection drops mid-sentence: chat continues on the same pad.
- A checked line is edited: its verdict and every later verdict clear until rechecked.
- English → Spanish → French → English mid-problem: no work lost, no stale verdict.
- An unreadable link and a scanned PDF page: both reported, neither silently skipped.
- A Test line misread by recognition: the student fixes it in review, and no points are lost.

Ask native Spanish and French speakers whether two hints keep their mathematical meaning and sound natural. Report that as a language check, not a learning study.

## Open questions and what comes after

### Settle at kickoff

- [ ] Does the challenge allow pre-existing code from Master Leeter and Office Hours Live, and how must reuse be disclosed?
- [ ] Demo length, judging criteria and submission format
- [ ] Team size, and who takes each role
- [ ] Is a tablet and stylus available for the demo?
- [ ] Does the venue network allow WebSocket voice connections?
- [ ] Course Cram or Office Hours Live as the submitted name? Course Cram is broader; Office Hours Live already has a deck.

### After the hackathon

| Stage | Adds | Ready when |
| --- | --- | --- |
| 1. More of Calc II | Templates and checkers for the other Integration Techniques topics | Each topic passes the same fixture tests |
| 2. Saved progress | Accounts, history, spaced retakes, consent and delete controls | Students can see and delete what is stored |
| 3. Scanned uploads | OCR for photos and scanned PDFs, with confirm-before-use | A low-confidence page never silently changes the map |
| 4. New subjects | More Algorithms and Data Structures topics (graphs, dynamic programming); physics with force-diagram checks | Each has its own checker; no fake universal checker |
| 5. Instructor view | Instructor-confirmed maps and weights; class-level gaps, with consent | A pilot instructor finds it useful |
| 6. Learning evidence | A small study comparing Test scores with and without Course Cram | Results reported with raw numbers |

The rule that carries through every stage: a subject is labelled available only when its checker is built and tested.

## Sources

- [Master Leeter repository and README](https://github.com/ATMmonitor667/Master_Leeter)
- Office Hours Live blueprint, architecture and roadmap (team files in the AI-Innovation-Hackathon folder)
- [Gemini Live API limits, specs and languages](https://firebase.google.com/docs/ai-logic/live-api/limits-and-specs)
- [Mathpix digital ink API](https://mathpix.com/digital-ink), [billing](https://mathpix.com/docs/convert/billing) and [API pricing](https://mathpix.com/pricing/api)
- [Cortex Compute Engine](https://mathlive.io/compute-engine/)
- [OpenStax Calculus Volume 2, section 3.1 Integration by Parts](https://openstax.org/books/calculus-volume-2/pages/3-1-integration-by-parts)
