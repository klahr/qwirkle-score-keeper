# Qwirkle Score Keeper

A web page for keeping score in the board game Qwirkle, made for one phone passed around the table. It is plain HTML, CSS and JavaScript with no build step, server or accounts; data stays in the browser's local storage.

So far you can add and remove saved players, choose who plays and in what order, and score the game turn by turn, including swaps and passes. Turns advance automatically; tap a player to change whose turn it is. An arrow on a player's card points up or down when their last 3 turns are clearly better or worse than the average turn in the game. A graph below the score buttons shows each player's total turn by turn. The turns are listed below it, grouped in rounds, where any of them can be edited or deleted; deleting the latest one undoes it. End game asks who went out, adds the 6 point bonus, shows the final result with the graph replayed from the first turn, and saves the game to past games. Past games lists the finished games, newest first, with their date, scores and winner, below a table comparing the players' wins, average and best scores. An unfinished game opens again when the page loads. Short animations follow each change; they are off when the device asks for reduced motion. [BRIEF.md](BRIEF.md) describes the planned features.

## Run

There is nothing to install. In the project folder:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` directly as a file doesn't work, because browsers block JavaScript modules there.

## Test

With a current version of [Node.js](https://nodejs.org/) installed:

```sh
node --test
```

## Publish with GitHub Pages

1. Push the project to GitHub.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Choose the `main` branch and the `/ (root)` folder, then **Save**.

After a minute or so the page is at `https://<user>.github.io/<repository>/`. Every push to `main` publishes again. Keep all paths in the code relative so the page works under that subpath. The empty `.nojekyll` file makes GitHub serve the files as they are.

## Layout

- `index.html`: the page, with one section per view
- `css/styles.css`: styles, phone first
- `js/main.js`: entry point
- `js/ui/`: display code, which may use the DOM
- `js/logic/`: logic without DOM access, tested with Node
- `test/`: tests for `js/logic/`
