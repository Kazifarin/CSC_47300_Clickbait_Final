# Release checklist (R6.2)

Run by Rahat at the end of Wave 6. Backup: Firdosi.

## Before the freeze

1. R6.1 code tutor: merged with `NEXT_PUBLIC_FEATURE_DSA` on only if its checkpoint passed; otherwise merged with the flag off.
2. Announce the freeze in the team chat. From then on, only fix pull requests, in order of severity: a broken demo step first, cosmetic last.

## Release

1. Merge the final pull requests in the plan's order (P6.1 and F6.1 can merge any time).
2. On a clean clone: `npm ci`, then `npm run release:check`. It checks the server settings, looks for key values in `NEXT_PUBLIC_` variables and tracked files, then runs typecheck, lint, test and build.
3. Tag and push: `git tag v1.0 && git push origin v1.0`.
4. Deploy (for example to Vercel) with these set on the host, never in the repo:
   - `GEMINI_API_KEY`, `GEMINI_LIVE_MODEL`, `GEMINI_TEXT_MODEL`
   - `MATHPIX_APP_ID`, `MATHPIX_APP_KEY`
   - `NEXT_PUBLIC_FEATURE_LANGS`, `NEXT_PUBLIC_FEATURE_DSA` (`1` only for features whose checkpoint passed)
5. Check the API quota for the judging window in Google AI Studio.

## On the deployed site

Use the demo laptop and the tablet, each in a fresh browser profile, on the venue network and on a phone hotspot.

- [ ] The demo script passes twice in a row: upload, map, lesson, voice Practice, Test, result, Replay, dashboard.
- [ ] Voice: mic permission works over https; the tutor is silent while writing and stops when cut off.
- [ ] Test pages: no voice session and no `/api/voice/token` request (check the browser's network tab).
- [ ] `/dev/*` pages return 404 in production.
- [ ] Browser storage cleared before judging (old attempts would show on the dashboard).

## Fallbacks

- The `wave-4` tag stays deployable as a backup.
- If live voice fails on stage, continue in chat on the same pad.
- Show the backup recording (M6.1) only if it is clearly labelled as a recording.
