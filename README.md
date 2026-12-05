# Ritual — a daily wellness tracker

A calm, private app for four routines:

| Routine | When | Default reminder |
| --- | --- | --- |
| Iron | Every other day | 9:00 PM |
| Red light mask | Every other day (alternates with iron) | 9:00 PM |
| Vitamin D | Every day | 9:00 PM |
| Magnesium | Every night | 11:00 PM |

You can add as many routines of your own as you like (B12, omega-3, a walk…) in
**Settings → Routines & reminders → Add a routine**: every day, every few days, or
chosen weekdays, each with its own reminder, icon, colour and note. Routines can be
edited, stopped (history kept, can be restored) or deleted.

Everything is stored on the phone. There is no account, and no health data is
sent anywhere.

## Run it on this Mac

```bash
npm install
npm run dev
```

Open the address it prints (for example `http://localhost:5173`). To try it on
an iPhone on the same Wi-Fi, open the `Network:` address it prints in Safari.

```bash
npm test        # schedule, reminder, stats and storage tests
npm run build   # production build in dist/
```

## Two ways to put it on an iPhone

### Option A — Home Screen web app (quickest, free)

1. Host the `dist/` folder on any HTTPS static host (Netlify, Vercel, GitHub Pages, Cloudflare Pages).
   It's only files, so no personal data is uploaded. Your data stays on your phone.
2. On an iPhone, open the address in **Safari** → **Share** → **Add to Home Screen**.
3. Open Ritual from the Home Screen icon → Settings → **Allow reminders**.

**Limits of this option:** iOS only lets a web app show a reminder while the app is
open or recently in the background. If the app is fully closed at 9 PM the
reminder can't be sent. When you next open the app, anything still waiting is
shown at the top of *Today*.

### Option B — Real iPhone app (reliable reminders)

The `ios/` folder is a native Xcode project (built with Capacitor). It schedules
the next 14 days of reminders with iOS itself, so they arrive even when the app is
closed.

1. Make sure Xcode → **Settings → Components** has the **iOS** platform (already done on this Mac).
2. Run:
   ```bash
   npm run ios
   ```
   This builds the web code, copies it into the Xcode project and opens Xcode.
3. In Xcode, select the **App** target → **Signing & Capabilities** → choose your Apple ID team.
4. Plug in an iPhone, select it at the top of Xcode, and press **Run**.
   On the iPhone: Settings → General → VPN & Device Management → trust your developer profile.

With a free Apple ID the app has to be re-installed from Xcode every 7 days. A paid
Apple Developer account ($99/year) removes that limit and allows TestFlight.

After changing the code, run `npm run ios:sync` and press Run in Xcode again.

Note: `ios/App/App/AppDelegate.swift` includes a small `SceneDelegate` and
`Info.plist` declares it. iOS 27 refuses to open apps without this, so keep both.

## How the schedule works

- The schedule is calculated from a start date and whether that day is an
  iron day or a mask day. Every future day is worked out from that, so nothing
  needs to be stored per day and nothing resets.
- Changing the schedule adds a new "chapter" from a chosen date. Earlier days keep
  the schedule they had, so history stays accurate.
- Routines you add work the same way: each has its own "chapters" of frequency, so
  changing how often applies from today and never rewrites past days.
- A missed dose never moves the alternation. Nothing is ever marked done
  automatically.
- Dates are stored as calendar days (`2026-12-05`) in the phone's local time. Day
  maths is done in UTC, so daylight-saving changes and timezones can't shift a day.

## Project layout

```
src/lib/        pure logic (no UI): dates, schedule, stats, reminders, storage, backup
src/state/      app state store, navigation, reminder engine
src/components/ reusable UI: cards, sheets, toggles, rings
src/pages/      Today, Calendar & History, Insights, Tips, Settings, Onboarding
ios/            native iPhone project (Capacitor)
```

## Health information

Tips are general and educational, written from the NIH Office of Dietary
Supplements fact sheets and standard LED-device guidance. The app does not suggest
doses, does not assume any condition, and tells the user not to double a missed
dose. It is not medical advice.
