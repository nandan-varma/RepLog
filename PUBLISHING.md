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
| Tooling | asc profile `release` is the App Manager team key and the default. Profile `personal` is the old Developer key and can't edit metadata. `asc web` uses an Apple web session (nandanvarma@icloud.com) for privacy and age rating. |

If App Review sends a message, read it with `asc web review show --app 6795766755` and reply in App Store Connect.

## Android: Google Play

| | |
|---|---|
| Play Console | personal account `4753874692882477780`, app `4974573868153617064` |
| Production | Locked until a closed test has had at least 12 opted-in testers for 14 days. This rule applies to all personal accounts and can't be skipped. |
| Closed test | Track "Closed testing - Alpha" (API name `alpha`), 178 countries, tester lists "Friends" (3) and "Internal Testers" (1), feedback to contact@nandan.fyi |
| Build | EAS build `86d23651-07dc-4dde-8f85-d313d5b65d2c`, versionCode 6, signed with the EAS upload key (SHA-1 `C1:B8:6A…`) |
| Upload key | The original upload key (SHA-1 `4B:43:71…`) came from a deleted 2025 EAS project and is gone. A reset to the EAS key was requested and becomes valid **2026-12-17 12:24 PM**. |
| Scheduled | Automation `aut_27b6258250015dXqwxalLK2ZUZ` runs `eas submit -p android --profile production --id 86d23651…` on 2026-12-17 at 2:00 PM Pacific and reports back |
| Service account | `play-publisher@replog-publishing-i863e.iam.gserviceaccount.com` (GCP project `replog-publishing-i863e`). Key at `~/.config/replog/play-service-account.json`, also stored in EAS for submissions. Has release, testing-track and store-listing permissions on RepLog only. |
| Done | Listing (title, short and full description, icon, feature graphic, six 9:16 screenshots), Data safety (name and fitness processed ephemerally; other user content optional and stored, because of coach reports), countries and testers on the track |
| Pending review | Track setup, listing and app content go to Google with the first closed-test release. "Send app for review" stays disabled until a release exists. |

### Still to do on Android

1. After Dec 17: confirm the scheduled submit succeeded, then send the app for review in Publishing overview if the API commit didn't already.
2. Recruit testers: add at least 8 more emails to a tester list, or switch the track to a Google Group, and share the opt-in link from the track's Testers tab. Keep at least 12 opted in for 14 days.
3. Then apply for production in the Play Console dashboard (a short questionnaire about the test), and roll out version 6 or newer to production.
4. Change the landing page Play caption from "Android: coming soon" (`server/src/pages.ts`) once the app is live.

## Website

replog.nandan.fyi is the Cloudflare Worker `replog-api`. It serves the landing page, the privacy policy (which covers coach reports), `/api/chat` and `/api/report` (KV namespace `REPORTS`). Deploy it with `pnpm -C server run deploy`.