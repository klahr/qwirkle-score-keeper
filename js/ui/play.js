import { loadGame } from '../logic/game.js';
import { element, playerBadge } from './elements.js';

const empty = document.getElementById('play-empty');
const list = document.getElementById('play-players');

function playerItem(player, isCurrent) {
  const item = element('li', 'player');
  item.append(playerBadge(player), element('span', 'player-name', player.name));
  if (isCurrent) {
    item.setAttribute('aria-current', 'true');
    item.append(element('span', '', 'Your turn'));
  }
  return item;
}

export function startPlay(storage) {
  function render() {
    const game = loadGame(storage);
    empty.hidden = Boolean(game);
    list.hidden = !game;
    const players = game?.players ?? [];
    list.replaceChildren(...players.map((player) => playerItem(player, player.id === game.currentPlayerId)));
  }

  window.addEventListener('hashchange', render);
  render();
}
