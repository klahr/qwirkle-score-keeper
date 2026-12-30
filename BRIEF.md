# Qwirkle Score Keeper
A web page on GitHub Pages for keeping score in the board game Qwirkle, for people playing around the same table.

## Users & purpose
Players of a Qwirkle game who want to record each turn's score and follow how the game is going. The main device is one phone passed around the table, so the layout is designed for phones first.

## Core features
- **Players:** add and remove players, each with a name, color and emoji.
- **Game setup:** check which of the saved players are in this game and set their turn order.
- **Play view:** score turn by turn using a grid of buttons from 1 to 15, plus entry of a custom score.
- **Swap / pass:** a "Swap / pass" button records 0 for the turn and moves to the next player.
- **Turn order:** advances automatically after each turn; tap to override whose turn it is.
- **Form arrow:** a player's card shows an animated up or down arrow when the average of their last 3 turns is more than 25% above or below the average turn of everyone in the game. Swaps count as 0; there is no arrow before a player's third turn.
- **History:** the list of turns is shown at the bottom of the play view, grouped in rounds with the latest first. A new round starts when a player who already had a turn in the round plays again. Any turn can be edited or deleted.
- **End of game:** tap "End game" and pick who went out, with the last scorer preselected. That player gets 6 bonus points automatically. The final result ranks the players; those tied for the highest score share the win. It stays in the play view until a new game starts.
- **Past games:** a list of finished games with date, players, scores and winner.
- **Player comparison:** the past games page compares everyone who has played: wins out of games played, average score and best score. A shared win counts for each winner.
- **Graph:** shows each player's score progression during the game. The final result shows it too, replayed from the first turn when the game ends.
- **Animation:** animate the game where possible.

## Data & storage
Data is saved in the browser's local storage, with no server.
- Saved players.
- Past games: date, players, scores, turns (for the graph), who went out and winner or winners.
- The unfinished game, which resumes automatically after a reload or a locked phone.

## Platform & stack
A static web page in plain HTML, CSS and JavaScript with no build step, used mainly in a phone browser.

## Auth & accounts
None. No login or accounts.

## Deployment & hosting
GitHub Pages, serving the files directly from a branch. Use relative paths so the page works under a repository subpath.

## Out of scope
Not part of the first version:
- Online sync
- Accounts
- Multi-device play
- Offline install
- Statistics across games beyond the player comparison

## How to run and check
- **Install:** nothing to install for the page itself.
- **Run:** `python3 -m http.server 8000` in the project folder, then open `http://localhost:8000`.
- **Build:** none.
- **Test:** `node --test`, using Node's built-in test runner for the scoring, turn order and storage logic, kept separate from the page's display code.
- **Before finishing a change:** tests pass, and a full game works at phone width with no console errors: set up, score, swap or pass, edit a turn, reload, end the game and see it in past games.

## Open questions
None.
