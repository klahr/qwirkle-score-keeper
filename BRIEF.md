# Qwirkle Score Keeper
A web page on GitHub Pages for keeping score in the board game Qwirkle, for people playing around the same table.

## Users & purpose
Players of a Qwirkle game who want to record each turn's score and follow how the game is going. The main device is one phone passed around the table, so the layout is designed for phones first.

## Core features
- **Players:** add and remove players, each with a name, color and emoji.
- **Game setup:** check which of the saved players are in this game and set their turn order.
- **Play view:** score turn by turn using a grid of buttons from 1 to 15, plus entry of a custom score.
- **Full screen:** a button in the upper right corner of the play view turns full screen on and off. It is left out in browsers that don't let a page go full screen.
- **Hide total scores:** an eye button in the upper right corner of the play view hides the total scores during the game, so they don't spoil the result. Each player then shows the score of their last turn instead, and the graph is hidden. The turns stay in the history, and the final result always shows the scores. The choice is remembered, also for later games; totals are shown until it is changed.
- **Swap / pass:** a "Swap / pass" button records 0 for the turn and moves to the next player.
- **Turn order:** advances automatically after each turn; tap to override whose turn it is.
- **History:** the list of turns is shown at the bottom of the play view, grouped in rounds with the latest first. A new round starts when a player who already had a turn in the round plays again. Any turn can be edited or deleted.
- **End of game:** tap "End" and pick who went out, with the last scorer preselected. That player gets 6 bonus points automatically. The final result ranks the players; those tied for the highest score share the win. It stays in the play view until a new game starts.
- **Past games:** a list of finished games with date, players, scores and winner.
- **Player comparison:** the past games page compares everyone who has played: wins out of games played, average score and best score. A shared win counts for each winner.
- **Graph:** shows each player's score progression during the game, as a smooth curve through their total after each round. Rounds are those in the history; in the latest round a line is level until the player has had their turn. The final result shows it too, replayed from the first round when the game ends. A light gray dashed line shows the pace of an average player: the running total of the typical score for each player's 1st turn, 2nd turn and so on in earlier games, for as many turns as each player has had. The typical score is a moving average over the turn numbers up to 2 before and after; where fewer than 3 earlier games got that far, it is the average of all turns. The line is left out until there is an earlier game.
- **Animation:** animate the game where possible.

## Data & storage
Data is saved in the browser's local storage, with no server.
- Saved players.
- Past games: date, players, scores, turns (for the graph), who went out and winner or winners.
- Whether total scores are shown during a game.
- The unfinished game, which resumes automatically after a reload or a locked phone.

## Platform & stack
A static web page in plain HTML, CSS and JavaScript with no build step for local use, used mainly in a phone browser.

## Auth & accounts
None. No login or accounts.

## Deployment & hosting
GitHub Pages, published by a GitHub Actions workflow on every push to `main`. It copies the CSS and JavaScript as they are into a folder named after the commit and points the published `index.html` at it, so a browser never mixes files from two releases. The files of earlier commits stay available for pages still in a browser's cache. Use relative paths so the page works under a repository subpath.

## Out of scope
Not part of the first version:
- Online sync
- Accounts
- Multi-device play
- Offline install
- Statistics across games beyond the player comparison and the average in the graph

## How to run and check
- **Install:** nothing to install for the page itself.
- **Run:** `python3 -m http.server 8000` in the project folder, then open `http://localhost:8000`.
- **Build:** none for local use. Publishing runs `scripts/build-site.sh`, which only copies files and changes the paths in `index.html`.
- **Test:** `node --test`, using Node's built-in test runner for the scoring, turn order and storage logic, kept separate from the page's display code, and for the publishing script and the recovery script in `index.html`.
- **Before finishing a change:** tests pass, and a full game works at phone width with no console errors: set up, score, swap or pass, edit a turn, reload, end the game and see it in past games.

## Open questions
None.
