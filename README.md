# Overload

A small phone-first web app for running percentage-based powerlifting programs.

- Enter your 1RM and it works out every weight in the program, rounded to your plates.
- Tap each set to check it off. The next session sits at the top, with the plates to load per side.
- Built in: Russian Squat Routine, Smolov Jr (squat and bench), Coan-Phillipi deadlift, Sheiko #37, 5/3/1 Boring But Big, Texas Method, Candito 6 Week Strength and a 4-week meet peak. You can add any other program in a short text format (Programs tab).
- Change a 1RM part way through and every weight recalculates. Your checkmarks stay.
- When you finish a cycle it suggests new maxes from your heaviest completed sets (for example the 105% single in the Russian routine).
- History tab: a chart of each lift's max over time, every cycle you've run, and a dated log of finished sessions.
- Tap a set when it's done. Press and hold to log the reps and weight you actually did (sets marked `1+` always ask). Logged sets show in blue, missed reps in red.
- Undo after marking a session done, clearing checks, deleting a cycle or program, or restoring a backup.
- Estimated max: logged sets (Epley formula, up to 10 reps) and heavy singles suggest an updated 1RM. You can also log a tested max on the History tab. New programs start from your latest max.
- Session notes, shown in the schedule and in History.
- Every finished session shows its date (in History and the schedule). Tap a date to set or correct it.
- Training max: "Train off (% of 1RM)" takes every percentage from, say, 90% of your max.
- Program editor has "Repeat last week" and "Add a day" buttons.
- Rest timer: checking off a set starts a countdown (3 minutes by default, change it in Maxes & settings) with a buzz and beep when it's up. The screen stays on while it runs.
- Goals: set a target max with an optional date. History shows how close you are and forecasts when you'll hit it from your recent maxes.
- Export every set, tested max and bodyweight entry to a spreadsheet (CSV) from the Backup tab.
- First-run welcome: a new phone asks for a name, units and maxes, then offers "Help me choose", "I know which program I want" or "Restore my data".
- Help me choose (Programs tab): five questions (goal, days a week, length, experience, meet coming up) recommend a built-in program with the reasons it fits, two alternatives, and the option to build one from your answers.
- A page for each lift (History → Your lifts): current max, best single and best 5, goal progress, max chart, weekly volume for the last 12 weeks, records and recent sessions.
- Build a program: answer a few questions (goal, lifts, days a week, weeks, experience) and Overload writes a volume, strength or peaking block, with deloads and an optional max test week.
- Records: your heaviest weight for 1 to 10 reps on every lift, with dates. Beating one shows a 🏆 the moment you check off the set.
- Year in review: sessions, total weight lifted, records, max gains and your best month, with a shareable image.
- Preview any program before you start it (Programs tab): what it is, who it suits, a week-by-week chart of volume and intensity, and every session laid out, with weights if you enter a 1RM. "Show my program" on the Training tab shows your current cycle the same way, and Share sends a link to that view.
- Share a program you made: the Share button sends a link that opens Overload with the program ready to add.
- Backup: "Save backup to Files…" opens the share sheet (iCloud Drive, Google Drive, email); "Copy backup" copies it as text. Restore from a pasted backup or a file.
- A reminder to back up after a few sessions without one.
- Skip a session (with an optional reason) or tap "Do next" to train a later session first. Skipped sessions show dashed in the schedule and can be unskipped.
- Calendar on the History tab: training days in red, skipped days outlined. Tap a day to see what you did.
- Bodyweight log with a chart, and your DOTS score from your latest squat, bench and deadlift maxes.
- Cloud backup: sign in with Google on the Backup tab and your log is backed up automatically after every change. Sign in on a new phone to restore it.
- Works offline and can be added to your home screen. Data is stored on the device. Use the Backup tab to copy it out.

## Crew: sharing progress

The Crew tab lets you share your progress with people you pick, and follow theirs.
Nothing is shared until you turn on "Share my progress"; turning it off deletes the shared copy.
"Invite someone" sends a link. When someone opens it you get an Allow / Decline request, and you can
remove anyone later. Each phone gets an anonymous identity; clearing the app's data creates a new one,
so you'd reconnect, unless you've signed in with Google (Backup tab), which keeps the same identity.
The top of the tab shows highlights from the last three weeks: new bests, tested maxes and finished cycles.
If you're running the same program as someone in your crew, their page shows you side by side.
People you share with can react to your sessions (💪 🔥 👏 🏆); reactions show in your History log.

Data lives in the `overload-f56fe` Firebase project (Firestore + anonymous auth). Security rules are
in `firestore.rules`: paste them into Firebase console > Firestore Database > Rules and publish.

## Program format

```
Week 1
Day 1 - Heavy
Squat: 5x5 @80%
Bench: 1x5 @75%, 1x3 @85%, 1x1+ @90%
Pause Squat [Squat]: 3x3 @65% 2 sec pause
Rows: 4x10 @135
```

- `5x5` is sets x reps. `1+` means as many reps as possible.
- `@80%` is a percent of that lift's 1RM. `@135` with no `%` is a fixed weight.
- `@70%+10lb` is a percent plus a fixed amount; lb and kg are converted to the units you train in.
- A description line `# Train off: 90` makes the start screen default to a 90% training max for that program.
- `[Squat]` makes a variation use the Squat 1RM.
- Commas separate set groups for one lift. Anything after the weight is a note.
- Lines starting with `#` before the first week are the program's description.

## Tests

The `tests/` folder checks the app automatically. They run on GitHub after every push (the Actions tab shows the result),
and you can run them yourself with Node 22:

```
npm install
npx playwright install chromium
npm test
```

- `tests/logic.test.js` covers program parsing, weight maths (training max, rounding, lb/kg), estimated maxes, DOTS and share links. It also checks that every built-in program loads without errors.
- `tests/app.test.js` uses the app like a person on a phone. It covers the welcome screen, Help me choose, starting a program, checking off sets, the rest timer, logging reps, skip and "Do next", undo, previews, share links, history, goals, CSV export, backup and restore, and working offline.

The tests open the page with `?test` in the address. That makes the app expose its functions to the tests and does nothing else.
Crew and Google sign-in talk to the real Firebase project, so they aren't part of this suite.

## Updating the live app

The live site at https://weaponx124.github.io/LiftingApp/ is served from the `main` branch. Merge or push changes to `main` and phones pick them up on the second launch after the update.

## Running it

It's a static site: `index.html`, `manifest.webmanifest`, `sw.js`, `icon.svg`. Host it anywhere (GitHub Pages, Netlify, etc.), open it on your phone, and use "Add to Home Screen".
