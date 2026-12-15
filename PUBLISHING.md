This file is temporary. Delete it once both stores are live.

# Publishing status (updated 2026-12-15)

## iOS: App Store

| | |
|---|---|
| App Store Connect | app id `6795766755`, bundle `com.nandanvarma.replog` |
| Version | 1.0.0, build 7, submitted 2026-12-15, **Waiting for Review** |
| Release | Manual: after approval, release with `asc versions release --version-id fb24d4b1-5b0f-4b8e-adfb-6639b9c5a749 --confirm` or from App Store Connect |
| Availability | Free, 174 of 175 regions. China mainland is excluded because an AI chatbot needs a government licence there. |
| Done | Listing text from `app/store.config.json`, six 6.9" screenshots (`app/store-screenshots/iphone-69`, uploaded as JPEG with no alpha), age rating 4+, App Privacy (name, fitness, other user content, all not linked to the user), content rights (uses third-party content, CC BY-SA art), review notes (no login, coach disclosure, report a reply, Apple Health) |
| Accessibility | iPhone accessibility labels saved as a draft: Dark Interface and Reduced Motion only, the only ones verified in code. Apple publishes them only once the app is live; then run `asc accessibility update --id e461cd60-9cf4-467e-892f-ec4270c0a2d0 --publish true`. Add VoiceOver or Larger Text after testing them on a device. |
| China compliance | The Security Assessment and AIGC declarations are left unanswered on purpose. The app isn't distributed in China mainland, and answering "doesn't apply" would be inaccurate for an AI chat feature. |
| Agreements | All active. EU DSA trader status: declared non-trader (free app). |
| Tooling | asc profile `release` is the App Manager team key and the default. Profile `personal` is the old Developer key and can't edit metadata. `asc web` uses an Apple web session (nandanvarma@icloud.com) for privacy and age rating. |

If App Review sends a message, read it with `asc web review show --app 6795766755` and reply in App Store Connect.

## Android: Google Play

| | |
|---|---|
| Play Console | personal account `4753874692882477780`, app `4974573868153617064` |
| Production | Locked until a closed test has had at least 12 opted-in testers for 14 days. This rule applies to all personal accounts and can't be skipped. |
| Closed test | Track "Closed testing - Alpha" (API name `alpha`), 178 countries. Testers come from the Google Group replog-beta@googlegroups.com, which anyone can join. Feedback goes to contact@nandan.fyi. |
| Beta page | https://replog.nandan.fyi/beta: join the group, opt in at https://play.google.com/apps/testing/com.nandanvarma.replog, install. Both Play badges on the site link there. |
| Build | EAS build `385309b1-d235-4983-9c49-305e228a3cf2`, versionCode 7, signed with the EAS upload key (SHA-1 `C1:B8:6A…`). `app.json` blocks the unused `SYSTEM_ALERT_WINDOW` and external storage permissions. versionCode 6 (`86d23651`) is superseded. |
| Upload key | The original upload key (SHA-1 `4B:43:71…`) came from a deleted 2025 EAS project and is gone. A reset to the EAS key was requested and becomes valid **2026-12-17 12:24 PM**. |
| Scheduled | Automation `aut_27b6258250015dXqwxalLK2ZUZ` runs `eas submit -p android --profile production --latest` on 2026-12-17 at 2:00 PM Pacific and reports back |
| Service account | `play-publisher@replog-publishing-i863e.iam.gserviceaccount.com` (GCP project `replog-publishing-i863e`). Key at `~/.config/replog/play-service-account.json`, also stored in EAS for submissions. Has release, testing-track and store-listing permissions on RepLog only. |
| App content | All declarations done (Advertising ID: not used; the manifest has no AD_ID permission). The Policy page shows "You're all caught up". |
| Done | Listing (title, short and full description, icon, feature graphic, six 9:16 screenshots), Data safety (name and fitness processed ephemerally; other user content optional and stored, because of coach reports), countries and testers on the track |
| Pending review | Track setup, listing and app content go to Google with the first closed-test release. "Send app for review" stays disabled until a release exists. |

### Still to do on Android

1. Share https://replog.nandan.fyi/beta with friends now. The opt-in step only works once the release is live on Dec 17, but people can join the group today.
2. After Dec 17: confirm the scheduled submit succeeded, then send the app for review in Publishing overview if the API commit didn't already.
3. Once at least 12 testers have been opted in for 14 days, apply for production in the Play Console dashboard (a short questionnaire about the test), then roll out version 7 or newer to production.
4. After production goes live: point the Play badges back to the store listing and drop "join the beta" in `server/src/pages.ts`.

## Website

replog.nandan.fyi is the Cloudflare Worker `replog-api`. It serves the landing page, the privacy policy (which covers coach reports), `/api/chat` and `/api/report` (KV namespace `REPORTS`). Deploy it with `pnpm -C server run deploy`.