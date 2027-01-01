# Qwirkle Score Keeper

A web page for keeping score in the board game Qwirkle, made for one phone passed around the table. It is plain HTML, CSS and JavaScript with no server or accounts, and no build step to run it locally; data stays in the browser's local storage.

So far you can add and remove saved players, choose who plays and in what order, and score the game turn by turn, including swaps and passes. Turns advance automatically; tap a player to change whose turn it is. The eye button at the top hides the total scores and the graph during the game and shows each player's last turn score instead. A graph below the score buttons shows each player's total as a smooth curve through their own turns, with a light gray dashed line for how an average player's total grew over the turns of earlier games. The turns are listed below it, grouped in rounds, where any of them can be edited or deleted; deleting the latest one undoes it. End asks who went out, adds the 6 point bonus, shows the final result with the graph replayed from the first turn, and saves the game to past games. Past games lists the finished games, newest first, with their date, scores and winner, below a table comparing the players' wins, average and best scores. An unfinished game opens again when the page loads. Short animations follow each change; they are off when the device asks for reduced motion. [BRIEF.md](BRIEF.md) describes the planned features.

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

The workflow in `.github/workflows/pages.yml` publishes every push to `main`. To set it up:

1. Push the project, with the workflow, to `main` on GitHub.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. Open **Actions → Publish to GitHub Pages**, choose **Run workflow** on `main` and wait until it is done.

The page is then at `https://<user>.github.io/<repository>/`. Keep all paths in the code relative so the page works under that subpath.

GitHub lets browsers keep files for 10 minutes. So that they never mix files from two releases, `scripts/build-site.sh` copies `css/` and `js/` into `releases/<commit>/` and points the published `index.html` there. It includes the last 20 commits, because a cached `index.html` can still ask for the files of an earlier release. To see the published version of the latest commit locally:

```sh
site=$(mktemp -d)
sh scripts/build-site.sh "$site"
python3 -m http.server 8000 --directory "$site"
```

If the page can't start, a script in `index.html` fetches the files again and reloads, up to 3 times. Then it shows a message with technical details.

## Layout

- `index.html`: the page, with one section per view
- `css/styles.css`: styles, phone first
- `js/main.js`: entry point
- `js/ui/`: display code, which may use the DOM
- `js/logic/`: logic without DOM access, tested with Node
- `scripts/build-site.sh`: puts together the published site
- `test/`: tests for `js/logic/`, the recovery script in `index.html` and `scripts/build-site.sh`
