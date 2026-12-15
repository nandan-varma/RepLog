# RepLog

A free, open-source, local-first workout tracker for iOS and Android. Log a set in one tap, see your progress, and let an AI coach plan, log and edit for you. No account and no ads; workouts live on your phone, and Apple Health holds workouts and body weight.

Live: [replog.nandan.fyi](https://replog.nandan.fyi)

## Structure

- `app/` — the Expo app (SDK 58, Expo Router, TypeScript).
- `server/` — a Cloudflare Worker: `POST /api/chat` (the coach, rate-limited per IP) plus the homepage and privacy pages the stores require. The coach's tools have no server-side code; the app runs them on-device and streams results back.
- `packages/shared/` — the `Exercise` type and the coach's tool schemas, shared by app and server so they can't drift. Built to `dist/` on install.

## App stack

| Concern | Library |
| --- | --- |
| Navigation | Expo Router: native tabs, native stack, toolbars, link context menus, protected routes |
| UI | [HeroUI Native](https://heroui.com/docs/native) on [Uniwind](https://uniwind.dev), SF/Material symbols via expo-symbols |
| Motion | Reanimated springs (`src/lib/motion.ts`) |
| Data | expo-sqlite + [Drizzle ORM](https://orm.drizzle.team), generated migrations |
| Visuals | react-native-body-highlighter (muscle maps), react-native-gifted-charts, Legend List |
| Coach | AI SDK `useChat` with client-side tools (`src/lib/agent.ts`) |
| Health | @kingstinct/react-native-healthkit (workouts, body weight) |
| Live Activity | expo-widgets (`src/widgets/rest-timer.tsx`) |
| Import/export | papaparse (Strong and Hevy CSV), JSON backups |

How it fits together:

- `src/db/schema.ts` is the single source of truth for data. After changing it, run `pnpm exec drizzle-kit generate` in `app/`; migrations apply on launch.
- `src/db/live.ts` re-runs a query after any database write, so screens stay current without a state library.
- `src/db/actions.ts` holds every write; `src/db/queries.ts` every read. The coach calls the same actions.
- Settings are one zod-validated JSON row (`src/lib/settings.ts`).

## Develop

```bash
pnpm install

pnpm app      # expo start, from app/ (needs a development build: pnpm expo run:ios)
pnpm server   # wrangler dev, from server/
```

Checks: `pnpm -r exec tsc --noEmit`, `pnpm --filter replog-app lint`, `pnpm --filter replog-app test`, `cd app && pnpm dlx expo-doctor`.

Refresh the exercise dataset: `node app/scripts/update-exercises.mjs`. Re-match the bundled illustrations (CC BY-SA, see `CREDITS.md`) with `--art-src <dir of shallow clones>`; manual matches live in `app/scripts/art/overrides.json`.

Server config: `AI_LARGE_MODEL` is a var in `server/wrangler.jsonc`; the `OPENAI_API_KEY` secret goes in `server/.dev.vars` locally (see `.dev.vars.example`) and via `wrangler secret put OPENAI_API_KEY` in production.

## Deploy

- **Server → Cloudflare**: `pnpm -C server run deploy` (Worker `replog-api`, custom domain `replog.nandan.fyi` on the `nandan.fyi` zone).
- **App → EAS**: `cd app && eas build --profile production --platform ios|android`, then `eas submit`. `EXPO_PUBLIC_API_URL` in `app/.env` points at the production server.
- **iOS signing** needs the App Group `group.com.nandanvarma.replog` (registered) on `com.nandanvarma.replog` and `com.nandanvarma.replog.ExpoWidgetsTarget`, plus HealthKit on the app ID.