# Course Cram

**Team Clickbait, CSc 47300 Web Design final project (Fall 2026)**

Course Cram turns your class materials into a study path. Upload your syllabus to get a course map and a study plan, watch a short lesson, practice with an AI tutor while a checker marks every step, then take a Test.

## Team

| Member | Features |
| --- | --- |
| Ferdosi Hossain | Test: exam generator and grading |
| Rahat Hossain | Lesson video, AI tutor chat, Practice |
| Kazi Mehzabin | Syllabus upload and course map, Study plan |
| Aung Latt | Login and profile |

## Features

1. **Login (shown first).** Username and password, saved in a Supabase database. Any page sends a logged-out visitor to `/login`.
2. **Upload syllabus.** PDFs become a course map of units and topics, with page references. Works for any course, not just Calc II.
3. **Study plan.** Topics tested, scores, and a day-by-day plan up to the exam date.
4. **Lesson video.** An animated story video with captions, read aloud in English, Spanish or French.
5. **AI tutor chat.** Gemini gives hints in English. It never decides if work is right; the checker does.
6. **Practice.** One step per line; "Check this step" marks each line right or wrong.
7. **Test.** New problems each time, scored per skill with partial credit, and a link back to the part of the video to replay.

## Course requirements

- **CSR:** the login, profile, practice and Test pages run in the browser and load their data from the API.
- **Backend feature with dynamic routing:** `/api/users/[username]` loads and saves one user's data (`src/app/api/users/[username]/route.ts`).
- **User profile page:** `/profile` (`src/components/account/ProfileView.tsx`).
- **Content unique to each user:** Test results, uploaded course maps, warm-up results and "in your own words" answers, saved to the user's account in Supabase.
- **Database:** Supabase (Postgres). Tables `accounts`, `logins` and `saved_items`, set up by `supabase/schema.sql`.

## Tech stack

- **HTML:** written as JSX inside React components; `src/app/layout.tsx` holds `<html>` and `<body>`.
- **CSS:** `src/app/globals.css`, CSS modules (`account.module.css`, `story.module.css`) and Tailwind CSS.
- **JavaScript / TypeScript:** all app code (`.ts`, `.tsx`), plus scripts in `scripts/`.
- **React 19 and Next.js 16:** pages in `src/app`, components in `src/components`.
- **Node.js backend:** API routes in `src/app/api` (login, saved data, syllabus reader, AI tutor, Test grading); `src/proxy.ts` sends logged-out visitors to login.
- **Database:** Supabase (`@supabase/supabase-js`), used only from the server in `src/lib/server/users.ts`.
- **AI:** Google Gemini (`@google/genai`). **Math checking:** Compute Engine. **Math input:** MathLive and KaTeX.

## Run it

Needs Node.js 20.9 or newer.

```bash
npm install
npm run dev          # http://localhost:3000
```

For the AI tutor, create a file named `.env.local` next to `package.json`:

```
GEMINI_API_KEY=your-key-here
GEMINI_TEXT_MODEL=gemini-3.5-flash-lite
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SECRET_KEY=your-secret-key
```

Get a free Gemini key at aistudio.google.com → Get API key. Without it everything still works, and the tutor gives built-in replies instead of AI answers.

For the database, make a free project at supabase.com, open **SQL Editor**, paste `supabase/schema.sql` and click **Run**. Then copy the Project URL and a secret key from **Project Settings → API Keys** into `.env.local`. Without Supabase, accounts are saved in `data/users.json` instead.

Never commit `.env.local` (it's in `.gitignore`).

Then open the app, click **Create account**, and log in.

| Script | Does |
| --- | --- |
| `npm run dev` | Start the app |
| `npm run build` | Production build |
| `npm run typecheck` | Type check |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (`tests/unit`) |

## Project map

```
src/app/            Pages (one folder per web address) and api/ (the Node.js backend)
src/components/     React components: account, map, dashboard, lesson, pad, tutor, test, ui
src/lib/            Logic: math checker, tutor, Test generator and scoring, syllabus reader, accounts
src/content/        Data (JSON): the sample Calc II course, hints, lesson text, sample PDFs
public/             Images
tests/              Unit tests
```

## Limits

- Lessons, Practice and the Test are built for integration by parts. Other topics from an uploaded syllabus show "Lesson coming soon".
- Without a Gemini key, course maps come from the syllabus's own "Unit 1:", "Week 1:" or dated lines.
- Spanish and French video captions are drafts.

