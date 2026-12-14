# RepLog

A free, open-source, local-first workout tracker. Log a set in one tap, see your progress, and get optional AI coaching. No accounts and no ads; your workouts live on your phone.

Live: [replog.nandan.fyi](https://replog.nandan.fyi)

## Structure

- `app/` — the Expo app (SDK 58, Expo Router, TypeScript).
- `server/` — Vercel Functions proxying the two AI features (form tips, coach) so provider keys never ship in the app, plus the homepage and privacy pages the app stores require.
- `packages/shared/` — Zod schemas and types shared by `app` and `server`, built to `dist/` on install so the deployed functions can resolve it.

## App stack

| Concern | Library |
| --- | --- |
| Navigation | Expo Router: native tabs, native stack, modals |
| UI | [HeroUI Native](https://heroui.com/docs/native) on [Uniwind](https://uniwind.dev) (Tailwind classes) |
| Data | expo-sqlite + [Drizzle ORM](https://orm.drizzle.team) with generated migrations |
| Lists | Legend List |
| Search | Fuse.js over the bundled [free-exercise-db](https://github.com/yuhonas/free-exercise-db) dataset |
| Icons | SF Symbols / Material Symbols via expo-symbols |

How it fits together:

- `src/db/schema.ts` is the single source of truth for data. After changing it, run `pnpm exec drizzle-kit generate` in `app/`; migrations apply on launch.
- `src/db/use-live.ts` re-runs a query after any database write, so every screen stays current without a state library.
- `src/db/actions.ts` holds every write; `src/db/queries.ts` every read.
- A workout's rest timer end time is stored on the workout row, so it survives the app being killed. A local notification fires when it ends.

## Develop

```bash
pnpm install

pnpm app      # expo start, from app/ (needs a development build: pnpm expo run:ios)
pnpm server   # vercel dev, from server/
```

Checks: `pnpm -r exec tsc --noEmit`, `pnpm --filter replog-app lint`, `cd app && pnpm dlx expo-doctor`.

Refresh the exercise dataset: `node app/scripts/update-exercises.mjs`.

Server env vars (in `server/.env.local`, see `server/.env.example`):

```
OPENAI_API_KEY=
AI_SMALL_MODEL=gpt-5.6-luna   # form tips
AI_LARGE_MODEL=gpt-5.6-terra  # the coach
```

## Deploy

- **Server → Vercel**: `vercel deploy --prod` from the repo root (the project's Root Directory is `server`). `OPENAI_API_KEY` is required; the model variables are optional.
- **App → EAS**: `cd app && eas build --profile production --platform ios|android`, then `eas submit`. `EXPO_PUBLIC_API_URL` in `app/.env` points at the production server.