# RepLog

A free, open-source, local-first workout tracker for iOS and Android. Log a set in one tap, see your progress, and let an AI coach plan, log and edit for you. No account and no ads; workouts live on your phone, and Apple Health holds workouts and body weight.

Live: [replog.nandan.fyi](https://replog.nandan.fyi)

## Structure

- `app/` — the Expo app (SDK 58, Expo Router, TypeScript).
- `server/` — a Cloudflare Worker: `POST /api/chat` (the coach, rate-limited per IP), `POST /api/report` (users report a coach reply; stored in KV for 90 days), the landing page and the privacy policy. Static files (screenshots, badges, social image) are Workers Static Assets in `server/public/`. The coach's tools have no server-side code; the app runs them on-device and streams results back.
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

Server config: `AI_LARGE_MODEL` (a Workers AI model id) and the `COACH_ENABLED` kill switch are vars in `server/wrangler.jsonc`. The model runs through the Workers AI binding, so there is no API key. Reports: `pnpm -C server exec wrangler kv key list --binding REPORTS --remote`.

Store screenshots: open `replog://demo` in a development build (erases and seeds demo data), capture on a 6.9" simulator into `app/store-screenshots/iphone-69/`; Play versions (9:16) live in `app/store-screenshots/play/`. After changing them, refresh the landing page images with `server/scripts/media.sh`.

## Deploy

- **Server → Cloudflare**: `pnpm -C server run deploy` (Worker `replog-api`, custom domain `replog.nandan.fyi` on the `nandan.fyi` zone).
- **App → EAS**: `cd app && eas build --profile production --platform ios|android`, then `eas submit --profile production` (iOS: App Store Connect app 6795766755; Android: the closed-testing `alpha` track, using the Play service account key stored in EAS). `EXPO_PUBLIC_API_URL` in `app/.env` points at the production server. Store listing text lives in `app/store.config.json`.
- **iOS signing** needs the App Group `group.com.nandanvarma.replog` (registered) on `com.nandanvarma.replog` and `com.nandanvarma.replog.ExpoWidgetsTarget`, plus HealthKit on the app ID.

## Licence

Code: [GNU AGPL v3](LICENSE). Exercise illustrations: CC BY-SA 4.0, see [CREDITS.md](CREDITS.md).