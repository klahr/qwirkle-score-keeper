# Qwirkle Score Keeper: rules for Claude

[BRIEF.md](BRIEF.md) describes what this project is, for whom, and what is in and out of scope. Read it before you plan a change, and update it in the same change when a decision in it changes.

## Stack

A static web page in plain HTML, CSS and JavaScript with no build step for local use, used mainly in a phone browser.

## How to run and check

- **Install:** nothing to install for the page itself.
- **Run:** `python3 -m http.server 8000` in the project folder, then open `http://localhost:8000`.
- **Build:** none for local use. Publishing runs `scripts/build-site.sh` in `.github/workflows/pages.yml`; it expects `index.html` to load `css/styles.css` and `js/main.js`.
- **Test:** `node --test`, using Node's built-in test runner for the scoring, turn order and storage logic, kept separate from the page's display code, and for the publishing script and the recovery script in `index.html`.
- **Before finishing a change:** tests pass, and a full game works at phone width with no console errors: set up, score, swap or pass, edit a turn, reload, end the game and see it in past games.

## Conventions

- Keep each change small and focused, and leave the project working after it.
- Load CSS and JavaScript with relative paths and only from `css/` and `js/`, because each release gets its own folder.
- Match the style of the code around you; prefer the simplest code that works.
- Add or update tests with the code they test.
- Don't build what BRIEF.md puts out of scope, and don't settle its open questions on your own: ask.
- Keep the README's setup steps true when you change how to run the project.

## Before you finish

Run the checks under "How to run and check" and fix what they report. Say in your summary which ones you ran.
