# Contributing

Additions are welcome. UHF TV has a fixed design and a fixed structure, and contributions work within them.

## Ground rules

1. **The system design is settled.** Don't re-architect it.
2. **The categories are settled.** Don't add, remove, rename, merge or reorder sections.
3. **New work follows the existing design.** If it looks bolted on, it isn't ready.
4. **Keep it tasteful.** A few good things beat a lot of average ones.

If you think a rule should bend, open an issue and make the case before writing code. Pull requests that change
these without an agreed issue will be closed.

## System design

- It runs locally. The server binds to `127.0.0.1`, and the guard in [`proxy.ts`](proxy.ts) stays.
- One Next.js app, one SQLite file (`data/library.db`). No hosted services, accounts or telemetry.
- API keys stay optional. The app must work without any.
- Schema changes need a migration in [`lib/migrate.ts`](lib/migrate.ts) that keeps people's favorites and added streams.
- Add a dependency only when the platform or the current stack can't do the job.

## Categories

The sections are defined in [`lib/catalog.ts`](lib/catalog.ts). New content goes into one that already exists.

- Channels: [`lib/picks.ts`](lib/picks.ts)
- Motorsport: [`lib/motorsport.ts`](lib/motorsport.ts)
- Live TV: [`lib/iptv.ts`](lib/iptv.ts)
- Tech channel sorting: [`lib/tech-sections.ts`](lib/tech-sections.ts)

## Visual design

Swiss telemetry. The tokens are in [`app/globals.css`](app/globals.css), the shared controls in
[`components/ui.tsx`](components/ui.tsx). Use them.

- Near-black field, neutral greys, one signal red.
- Square corners, hairline rules.
- Inter Tight for language, IBM Plex Mono capitals for labels and readouts.
- Every element does something. No decorative motion, effects or status lines.

## Content

- Official or openly licensed sources only. No pirated streams or re-uploads.
- Pick channels for quality, not size. Say in the pull request why it belongs.
- Credit any dataset you bring in, and follow its license.

## Pull requests

- One change per pull request.
- Run `npm run lint`, `npx tsc --noEmit` and `npm run build` first.
- For anything visible, include a screenshot.
