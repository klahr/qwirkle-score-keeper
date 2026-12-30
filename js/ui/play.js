import {
  currentPlayer,
  loadGame,
  parseScore,
  playerTotal,
  recordTurn,
  saveGame,
  setCurrentPlayer,
} from '../logic/game.js';
import { SAVE_ERROR, element, playerBadge } from './elements.js';

const GRID_SCORES = Array.from({ length: 15 }, (_, index) => index + 1);

const heading = document.getElementById('play-heading');
const empty = document.getElementById('play-empty');
const gameSection = document.getElementById('play-game');
const scoreboard = document.getElementById('play-players');
const grid = document.getElementById('play-scores');
const form = document.getElementById('play-custom');
const scoreInput = form.elements.score;
const swapButton = document.getElementById('play-swap');
const errorText = document.getElementById('play-error');
const status = document.getElementById('play-status');

function scoreboardItem(game, player, onChoose) {
  const item = element('li', '');
  const button = element('button', 'scoreboard-player');
  const total = playerTotal(game, player.id);
  const label = `${player.name}, total ${total}`;
  button.type = 'button';
  button.append(
    playerBadge(player),
    element('span', 'scoreboard-name', player.name),
    element('span', 'scoreboard-total', total),
  );
  if (player.id === game.currentPlayerId) {
    button.setAttribute('aria-current', 'true');
    button.setAttribute('aria-label', label);
  } else {
    button.setAttribute('aria-label', `${label}. Make it their turn`);
  }
  button.addEventListener('click', () => onChoose(player.id));
  item.append(button);
  return item;
}

function turnHeading(player) {
  const turn = element('span', 'play-turn');
  // Only the name is cut off when it is too long for the line.
  turn.append(element('span', 'play-turn-name', player.name), element('span', '', '’s turn'));
  return [playerBadge(player), turn];
}

function showScoreError(message) {
  errorText.textContent = message;
  errorText.hidden = !message;
  scoreInput.setAttribute('aria-invalid', String(Boolean(message)));
}

export function startPlay(storage) {
  function render() {
    const game = loadGame(storage);
    empty.hidden = Boolean(game);
    gameSection.hidden = !game;
    heading.replaceChildren(...(game ? turnHeading(currentPlayer(game)) : ['Play']));
    // The buttons are replaced, so keep the keyboard focus on the same player.
    const focused = [...scoreboard.children].findIndex((item) => item.contains(document.activeElement));
    scoreboard.replaceChildren(...(game?.players ?? []).map((player) => scoreboardItem(game, player, choosePlayer)));
    scoreboard.children[focused]?.firstElementChild.focus();
  }

  function open() {
    scoreInput.value = '';
    showScoreError('');
    status.textContent = '';
    render();
  }

  // Leaves a typed score in place, so the player can be corrected before adding it.
  function choosePlayer(playerId) {
    status.textContent = '';
    const game = loadGame(storage);
    if (!game) {
      render();
      return;
    }
    const next = setCurrentPlayer(game, playerId);
    if (!saveGame(storage, next)) {
      status.textContent = SAVE_ERROR;
      return;
    }
    status.textContent = `It’s now ${currentPlayer(next).name}’s turn.`;
    render();
  }

  function score(points) {
    showScoreError('');
    status.textContent = '';
    const game = loadGame(storage);
    if (!game) {
      render();
      return;
    }
    const next = recordTurn(game, points);
    if (!saveGame(storage, next)) {
      status.textContent = SAVE_ERROR;
      return;
    }
    scoreInput.value = '';
    const result = points === 0 ? 'swapped or passed' : `scored ${points}`;
    status.textContent = `${currentPlayer(game).name} ${result}. Next: ${currentPlayer(next).name}.`;
    render();
  }

  function scoreCustom(event) {
    event.preventDefault();
    const { score: points, error } = parseScore(scoreInput.value);
    if (error) {
      status.textContent = '';
      showScoreError(error);
      scoreInput.focus();
      return;
    }
    // Closes the phone's keyboard, so the next player sees the grid.
    scoreInput.blur();
    score(points);
  }

  grid.append(...GRID_SCORES.map((points) => {
    const button = element('button', 'button-secondary score-button', points);
    button.type = 'button';
    button.addEventListener('click', () => score(points));
    return button;
  }));
  form.addEventListener('submit', scoreCustom);
  swapButton.addEventListener('click', () => score(0));
  scoreInput.addEventListener('input', () => showScoreError(''));
  window.addEventListener('hashchange', open);
  // Another tab changed the game.
  window.addEventListener('storage', render);
  open();
}
