import { currentPlayer, loadGame, parseScore, playerTotal, recordTurn, saveGame } from '../logic/game.js';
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

function scoreboardItem(game, player) {
  const item = element('li', 'scoreboard-player');
  item.append(
    playerBadge(player),
    element('span', 'scoreboard-name', player.name),
    element('span', 'scoreboard-total', playerTotal(game, player.id)),
  );
  if (player.id === game.currentPlayerId) {
    item.setAttribute('aria-current', 'true');
  }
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
    scoreboard.replaceChildren(...(game?.players ?? []).map((player) => scoreboardItem(game, player)));
  }

  function open() {
    scoreInput.value = '';
    showScoreError('');
    status.textContent = '';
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
