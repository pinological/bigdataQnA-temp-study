# ST7082CEM study course

Interactive revision for **ST7082CEM Big Data Management and Data Visualisation** (exam: 20 December 2026).

200 scenario-based multiple-choice questions in 10 topics, turned into a small web app that needs no server and no account.

## What it does

- **Today's session**: new questions plus the ones due for review (spaced revision: a wrong answer comes back the next day, right answers come back later).
- **Practice**: answer, see right or wrong at once, read a short study note. Wrong answers come round again at the end of the round.
- **Mock exam**: random questions from every topic, one timer, answers shown only at the end, results by topic.
- **Weak and flagged**: practise only what you miss or marked with the flag.
- **Read mode**: all questions with answers and notes, with search.
- **Progress**: accuracy per topic, streak, export and import of your progress as a file.
- Dark and light, works on phone and desktop, works offline after the first visit.

## Where the content comes from

Questions, options and the correct answers are taken from the lecturer's question bank (`Scenario-Based_Bank.docx`) and its Answer Key. The short "study notes" were written afterwards by AI and each one was checked against the key by a second, independent AI pass. They are study help, not course material: if a note and your lecture notes disagree, trust the lecture notes.

## Run it

Open `index.html` in a browser, or put the folder on any static host (GitHub Pages, Netlify, and so on). Offline mode and "install to home screen" need `http://` or `https://`, not `file://`.

Your progress is saved in your own browser only. Use Progress, then Export backup, to move it to another device.

## Files

`index.html`, `style.css`, `app.js`, `data.js` (the questions), `sw.js` (offline cache), `manifest.webmanifest`, `icon.svg`.

## High probability tab (added 19 Dec 2026)

`hp.js` lists 57 of the 200 questions that I rank as most likely to matter: the 20 strongest ("Top 20") and 37 more. They are picked for core definitions, classic comparisons, direct calculations and the standard tools of each topic. This is an estimate, not inside information about the real paper.

- Home has a "High probability" card: Top 20, All 57, Weak.
- The "Top picks" tab shows every pick with a one-line reason, and two timed mock exams (Top 20 in 25 min, All 57 in 60 min).
- New questions in "Today's session" now come from the high-probability list first.
- Read mode can filter "High probability only". Picked questions carry a star.
