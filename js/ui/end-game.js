import { WENT_OUT_BONUS, finishGame, lastScorerId, loadGame } from '../logic/game.js';
import { rankPlayers } from '../logic/past-games.js';
import { SAVE_ERROR, element, playerBadge } from './elements.js';

const dialog = document.getElementById('end-dialog');
const form = document.getElementById('end-form');
const choices = document.getElementById('end-choices');
const errorText = document.getElementById('end-error');
const resultSection = document.getElementById('play-result');
const winnerText = document.getElementById('result-winner');
const ranking = document.getElementById('result-ranking');
const newGameLink = document.getElementById('result-new-game');

// How long the second tap of a double tap can come after the first.
const DOUBLE_TAP_MS = 500;

function showError(message) {
  errorText.textContent = message;
  errorText.hidden = !message;
}

function choice(player, checked) {
  const label = element('label', 'player player-choice');
  const input = element('input', '');
  input.type = 'radio';
  input.name = 'went-out';
  input.value = player.id;
  input.checked = checked;
  label.append(input, playerBadge(player), element('span', 'player-name', player.name));
  return label;
}

function rankingItem(player, wentOutId) {
  const item = element('li', 'player');
  const text = element('span', 'turn-text');
  text.append(element('span', 'player-name', player.name));
  if (player.id === wentOutId) {
    text.append(element('span', '', `Went out: ${player.score - WENT_OUT_BONUS} + ${WENT_OUT_BONUS} bonus`));
  }
  item.append(
    element('span', 'player-position', `${player.rank}.`),
    playerBadge(player),
    text,
    element('span', 'result-score', player.score),
  );
  return item;
}

// Shows a finished game, or hides the result when there is none.
export function showResult(finished) {
  resultSection.hidden = !finished;
  if (!finished) {
    return;
  }
  const { players, winnerIds, wentOutId } = finished;
  const winners = players.filter(({ id }) => winnerIds.includes(id)).map(({ name }) => name);
  const names = new Intl.ListFormat('en').format(winners);
  winnerText.textContent = winners.length > 1 ? `🏆 ${names} share the win!` : `🏆 ${names} wins!`;
  ranking.replaceChildren(...rankPlayers(players).map((player) => rankingItem(player, wentOutId)));
}

export function closeEndDialog() {
  dialog.close();
}

// Calls onEnd after the game was finished, or when it turns out to be gone already.
export function startEndGame(storage, onEnd) {
  let endedAt = -Infinity;

  function open() {
    const game = loadGame(storage);
    if (!game) {
      onEnd();
      return;
    }
    const lastScorer = lastScorerId(game);
    choices.replaceChildren(...game.players.map((player) => choice(player, player.id === lastScorer)));
    showError('');
    dialog.showModal();
  }

  function finish(event) {
    event.preventDefault();
    const wentOutId = new FormData(form).get('went-out');
    if (!wentOutId) {
      showError('Choose who went out.');
      return;
    }
    if (!finishGame(storage, wentOutId)) {
      showError(SAVE_ERROR);
      return;
    }
    dialog.close();
    endedAt = performance.now();
    onEnd();
  }

  document.getElementById('play-end').addEventListener('click', open);
  document.getElementById('end-cancel').addEventListener('click', closeEndDialog);
  choices.addEventListener('change', () => showError(''));
  form.addEventListener('submit', finish);
  // The link appears where the dialog's button was, so a double tap there would skip the result.
  newGameLink.addEventListener('click', (event) => {
    if (performance.now() - endedAt < DOUBLE_TAP_MS) {
      event.preventDefault();
    }
  });
}
