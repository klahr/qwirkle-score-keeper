import { loadPastGames, newestFirst, playerStats, rankPlayers, winnerMessage } from '../logic/past-games.js';
import { enter, motionAllowed } from './animate.js';
import { element, playerBadge } from './elements.js';

const empty = document.getElementById('past-games-empty');
const list = document.getElementById('past-games-list');
const statsSection = document.getElementById('past-games-stats');
const statsRows = document.getElementById('stats-rows');

// No locale given, so the browser uses the user's own.
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' });
const averageFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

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

function statsRow(player, highest) {
  const row = element('tr', '');
  const heading = element('th', '');
  heading.scope = 'row';
  const label = element('span', 'stats-player');
  label.append(playerBadge(player), element('span', 'player-name', player.name));
  heading.append(label);
  const cell = (key, text) => element('td', player[key] === highest[key] ? 'stats-highest' : '', text);
  row.append(
    heading,
    cell('wins', `${player.wins} of ${player.games}`),
    cell('average', averageFormat.format(player.average)),
    cell('best', player.best),
  );
  return row;
}

function statsTableRows(stats) {
  const highestOf = (key) => Math.max(...stats.map((player) => player[key]));
  const highest = { wins: highestOf('wins'), average: highestOf('average'), best: highestOf('best') };
  return stats.map((player) => statsRow(player, highest));
}

// Lets the rows and games come in one after another; those far down the page don't wait longer.
function animateLists() {
  for (const items of [statsRows.children, list.children]) {
    [...items].forEach((item, index) => enter(item, 'translateY(1rem)', Math.min(index, 6) * 60));
  }
}

export function startPastGames(storage) {
  function render() {
    const games = newestFirst(loadPastGames(storage));
    empty.hidden = games.length > 0;
    list.hidden = games.length === 0;
    statsSection.hidden = games.length === 0;
    statsRows.replaceChildren(...statsTableRows(playerStats(games)));
    list.replaceChildren(...games.map(gameItem));
  }

  // Games finish in the play view or another tab, so redraw when this view opens or the data changes.
  window.addEventListener('hashchange', () => {
    render();
    if (location.hash === '#past-games' && motionAllowed()) {
      animateLists();
    }
  });
  window.addEventListener('storage', render);
  render();
}
