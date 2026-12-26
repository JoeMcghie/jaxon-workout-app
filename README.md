# Jaxon Training

A soccer-focused training log for a teen player. It's a web app that installs to the iPhone Home Screen and works offline. Built with TypeScript, React and Vite. All data stays on the phone (IndexedDB), with a backup file you can save and restore.

General exercise guidance only: not a substitute for a coach, physio or doctor.

## What's in version 1

- **Today:** morning check-in (sleep, soreness, energy, mood) with a green, amber or red readiness score; today's plan with a Start button; missed-session prompts (move, skip or mark done); weekly goals; a stand-alone timer (countdown presets and intervals).
- **Calendar:** week and month views, colour-coded by type, a load bar per day, and match day labels (Match −1, Match day, Match +1…). Repeating events, such as club training on Tuesday and Thursday. Warnings for hard work next to a match, strength on back-to-back days and stacking onto an already hard day. Move, skip or tick off sessions.
- **Workouts:** 10 soccer templates (injury prevention warm-up, lower body A and B, upper body and core, speed and agility, plyometrics, repeated sprints, recovery, pre-season, in-season). A builder with straight sets, supersets, circuits, intervals and timed holds, estimated time, easier and harder swaps, and scheduling onto the calendar.
- **Live session:** one part at a time, last session's numbers beside each set, one-tap logging, an automatic rest timer, a hold timer with a 3-2-1 lead-in and side switching, interval mode with sprint stopwatch, warm-up sets, a "Something hurts" button, smart pre-fill (small weight increases after two strong sessions, never more than 5%, at most once a week), and a summary with effort (RPE), training load and new PBs.
- **Rest timer and alarm:** big countdown, −15/+15/Skip, press and hold for a custom time, beeps at 10 s and 3-2-1, a loud tone and full-screen flash at zero that repeats every 5 s up to 3 times, optional voice cues. The screen stays awake during sessions.
- **Library:** 95 exercises across 9 categories, each with 3 coaching cues, common mistakes, easier and harder versions, search, filters, favourites, custom exercises and a "watch a demo" link.
- **Progress:** monthly summary, personal bests, a chart per exercise, full history.
- **Safety built in:** technique first (weights hidden until 2 sessions logged), barbell lifts locked until a parent allows supervised lifts, growth-phase mode, no max testing, and pain treated as a stop signal.
- **Settings:** profile, units (kg or lb), level, timer sounds, safety switches, backup and restore.

## iPhone limits (and what the app does about them)

- **No vibration:** Safari on iPhone doesn't support it, so alarms use sound and a screen flash.
- **Timers stop when the screen locks:** a web app is paused in the background. The app keeps the screen awake during sessions (Screen Wake Lock, iOS 16.4+). Times are saved as clock times, so the rest timer is right again when he comes back.
- **Silent switch:** Settings > "When the phone is on silent" picks between *Mix with music* (the silent switch mutes beeps) and *Play anyway* (beeps play on silent but may pause music). Try both with Jaxon's headphones.
- **No push notifications in version 1:** those need a small server (see version 2).
- **Data can be cleared:** iPhone can clear website data in rare cases, so the app asks for persistent storage, and Settings has *Save a backup*.

## Open and run it in Rider on Windows

1. Install **Node.js 22 LTS** from nodejs.org (the Windows installer). Restart Rider afterwards.
2. Unzip the project, then in Rider choose **File > Open** and pick the `jaxon-workout-app` folder.
3. Check **File > Settings > Languages & Frameworks > Node.js** shows your Node interpreter and npm.
4. Rider offers **npm install** in a banner when it sees `package.json`. Or open the **Terminal** tab and run:
   ```
   npm install
   ```
5. Start it:
   ```
   npm run dev
   ```
   and open the address it prints (http://localhost:5173). In Chrome, press F12 and turn on the device toolbar to see it phone-sized. You can also double-click `dev` in Rider's **npm** tool window, or add an **npm** run configuration with the `dev` script.
6. Other commands:
   ```
   npm test            # unit tests and a walk-through of the screens (Vitest)
   npm run typecheck   # TypeScript check
   npm run build       # production build into dist/
   npm run preview     # serve the production build locally
   npm run build:preview  # try-it build with sample data, into dist-preview/
   ```

### Trying it on the iPhone before publishing

Run `npm run dev -- --host`, then open the "Network" address it prints (like http://192.168.1.20:5173) in Safari on Jaxon's iPhone, on the same Wi-Fi. Windows may ask to allow Node through the firewall. Over plain http, keeping the screen awake and offline mode don't work, so test those on the published version.

## Where things are

```
src/
  App.tsx              tab bar and screen stacks
  db.ts                IndexedDB tables (Dexie) and first-run seeding
  types.ts             all record types
  data/exercises.ts    the starter library (edit or add exercises here)
  data/templates.ts    the soccer templates
  lib/                 logic: dates, recurrence, match planning, readiness,
                       progression, PBs, duration, sessions, backup, audio, wake lock
  screens/             one folder per tab, plus session/ for the live workout
  components/          shared UI, timers, sheets, pickers
  test/                Vitest tests
public/                icons (scripts/make-icons.py redraws the PNGs)
```

If you change `data/exercises.ts` or `data/templates.ts`, bump `SEED_VERSION` in `src/db.ts` so phones pick up the new built-ins. Jaxon's own workouts and custom exercises are kept.

## Publish it free on GitHub Pages (recommended)

The repo includes `.github/workflows/deploy.yml`, which tests, builds and publishes every time you push to `main`.

1. Create a free account at github.com if you don't have one.
2. Create a **new repository**, for example `jaxon-workout-app`. Public is simplest: GitHub Pages on a free account needs a public repo. The code holds no personal data.
3. In Rider: **VCS > Enable Version Control Integration > Git**, then **Git > Commit** (tick all files), then **Git > Push**. Rider asks for the remote URL (`https://github.com/<you>/jaxon-workout-app.git`) and helps you sign in to GitHub.
   Or in the terminal:
   ```
   git init
   git add .
   git commit -m "Version 1"
   git branch -M main
   git remote add origin https://github.com/<you>/jaxon-workout-app.git
   git push -u origin main
   ```
4. On GitHub, open the repo's **Settings > Pages**, and under **Build and deployment > Source** choose **GitHub Actions**.
5. Open the **Actions** tab and wait for "Deploy to GitHub Pages" to go green (about a minute). If it ran before step 4 and failed, click it and choose **Re-run all jobs**.
6. The app is live at `https://<you>.github.io/jaxon-workout-app/`.

After that, every push publishes a new version. The app shows "A new version is ready" with an Update button.

If you name the repo `<you>.github.io`, change `BASE_PATH` in the workflow to `/`.

## Or publish it free on Netlify

**From GitHub (auto-updates):** push the repo as above, then at app.netlify.com choose **Add new site > Import an existing project**, pick GitHub and the repo. `netlify.toml` already sets the build command (`npm run build`) and folder (`dist`). Every push redeploys.

**Drag and drop (no Git):** run `npm run build`, then at app.netlify.com go to **Sites** and drag the `dist` folder onto the page. Repeat with a fresh `dist` to update. You can rename the site in **Site configuration** to get an address like `https://jaxon-training.netlify.app`.

## Install it on Jaxon's iPhone

1. Open the app's address in **Safari** (it has to be Safari for Add to Home Screen).
2. Tap the **Share** button, scroll down and tap **Add to Home Screen**, then **Add**.
3. Open it from the new icon. It runs full screen like an app and works offline at the gym or field.
4. The first time, go through the short setup: name, gym experience, who supervises, and the soccer week.
5. In **Settings**, tap **Test the alarm** with the volume up, and check the silent-switch setting.
6. Save a backup now and then from **Settings > Backup** (it opens the Share sheet; choose **Save to Files**).

A parent should look over the **Safety** section in Settings: supervised barbell lifts, growth phase and technique first.

## Ideas for version 2

- Cloud sync and backup (Supabase or Firebase free tier), so a parent's phone can see a read-only weekly summary with load and sleep flags, and set guard rails.
- Push notifications for session reminders, the evening nudge and "rest over" on the Lock Screen (needs that server).
- Training load charts (weekly total and week-to-week change), fitness tests every 6 to 8 weeks, streaks and badges, and a ball skills tracker.
- Drag a session card to another day on the calendar (version 1 uses a Move button).
- Short demo videos or animations bundled with the starter exercises.
- Version 3: coach share links or QR codes, hydration and fuel tips. Apple Health or Apple Watch would need a native app.
