# RepLog agent notes

Expo app in `app/`, Cloudflare Worker in `server/`. Setup and checks are in README.md; App Store release steps are in PUBLISHING.md.

## Testing on the iPhone

- Test on the physical iPhone, not the Simulator (it overloads the Mac). Run one heavy build at a time. Find the device with `xcrun devicectl list devices`.
- Build, install and launch with `helpers xcode run` (see `--help`; `"destination":"device"`, `url` for the Metro payload, `logs:N` for device output).
- Native dependencies changed: `pnpm expo prebuild`, then `pod install` in `app/ios`. Otherwise don't rerun prebuild; it invalidates Xcode's cache. JS-only changes hot-reload over Metro; don't rebuild.
- Debug builds: start Metro with `pnpm expo start --dev-client`, then launch with the payload URL `<scheme>://expo-development-client/?url=http%3A%2F%2F<mac-lan-ip>%3A8081`. The first launch asks for Local Network access, which only I can approve on the phone.
- Release builds signed for the App Store won't install on the phone. For that build only, override `CODE_SIGN_STYLE=Automatic CODE_SIGN_IDENTITY="Apple Development" PROVISIONING_PROFILE_SPECIFIER=`. Launch with `--console` and confirm the app stays up for about 20 seconds.
- A locked phone refuses launches even though installs succeed: ask me to unlock it. If I say the phone is busy, stop touching it.
- Uninstalling the app doesn't delete the HealthKit data it wrote; only I can, in Settings › Health.
- Navigate with deep links, not taps. Fast Refresh closes the keyboard, so relaunch before judging layout.

## Store screenshots (Simulator)

- Build the Debug simulator app with Xcode signing, not `CODE_SIGNING_ALLOWED=NO`: unsigned builds lack Keychain and App Group entitlements.
- Pre-approve the URL scheme so deep links open without a prompt. App Store wants JPEG with no alpha; 6.9" is 1320×2868.

## Android

There is no Android SDK or device on this Mac. Android changes are code review only; say so in the report.
