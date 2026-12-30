import { loadPastGames, newestFirst, rankPlayers, winnerMessage } from '../logic/past-games.js';
import { element, playerBadge } from './elements.js';

const empty = document.getElementById('past-games-empty');
const list = document.getElementById('past-games-list');

// No locale given, so the browser uses the user's own.
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' });

function playerItem(player) {
  const item = element('li', 'past-game-player');
  item.append(
    element('span', 'player-position', `${player.rank}.`),
    playerBadge(player),
    element('span', 'player-name', player.name),
    element('span', 'past-game-score', player.score),
  );
  return item;
}

function gameItem(game) {
  const item = element('li', 'past-game');
  const heading = element('h2', 'past-game-date');
  const time = element('time', '', dateFormat.format(new Date(game.finishedAt)));
  time.dateTime = game.finishedAt;
  heading.append(time);
  const players = element('ol', 'past-game-players');
  players.setAttribute('aria-label', 'Final scores');
  players.append(...rankPlayers(game.players).map(playerItem));
  item.append(heading, element('p', 'past-game-winner', winnerMessage(game)), players);
  return item;
}

export function startPastGames(storage) {
  function render() {
    const games = newestFirst(loadPastGames(storage));
    empty.hidden = games.length > 0;
    list.hidden = games.length === 0;
    list.replaceChildren(...games.map(gameItem));
  }

  // Games finish in the play view or another tab, so redraw when this view opens or the data changes.
  window.addEventListener('hashchange', render);
  window.addEventListener('storage', render);
  render();
}
