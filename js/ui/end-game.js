import { WENT_OUT_BONUS, finishGame, lastScorerId, loadGame } from '../logic/game.js';
import { rankPlayers, winnerMessage } from '../logic/past-games.js';
import { confetti, countTo, enter, motionAllowed, pop } from './animate.js';
import { SAVE_ERROR, element, playerBadge } from './elements.js';
import { renderGraph } from './graph.js';

const dialog = document.getElementById('end-dialog');
const form = document.getElementById('end-form');
const choices = document.getElementById('end-choices');
const errorText = document.getElementById('end-error');
const resultSection = document.getElementById('play-result');
const winnerText = document.getElementById('result-winner');
const ranking = document.getElementById('result-ranking');
const graphSection = document.getElementById('result-graph-section');
const graph = document.getElementById('result-graph');

// How long the second tap of a double tap can come after the first.
const DOUBLE_TAP_MS = 500;
const COUNT_UP_MS = 800;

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

function celebrateWinners({ players, winnerIds }) {
  pop(winnerText, 1.05);
  [...ranking.children].forEach((item, index) => {
    const score = item.querySelector('.result-score');
    enter(item, 'translateY(1rem)', index * 60);
    countTo(score, 0, Number(score.textContent), index * 60, COUNT_UP_MS);
  });
  confetti(resultSection, players.filter(({ id }) => winnerIds.includes(id)));
}

// Shows a finished game, or hides the result when there is none. Celebrates only a game that just ended.
export function showResult(finished, pastGames, celebrate) {
  resultSection.hidden = !finished;
  if (!finished) {
    return;
  }
  const { players, wentOutId, turns } = finished;
  const animated = celebrate && motionAllowed();
  winnerText.textContent = winnerMessage(finished);
  ranking.replaceChildren(...rankPlayers(players).map((player) => rankingItem(player, wentOutId)));
  // Games finished before the turns were saved have no graph.
  graphSection.hidden = !turns?.length;
  if (!graphSection.hidden) {
    renderGraph(graph, finished, pastGames, { replay: animated });
  }
  if (animated) {
    celebrateWinners(finished);
  }
}

export function closeEndDialog() {
  dialog.close();
}

// Calls onEnd(true) after the game was finished, or onEnd(false) when it turns out to be gone already.
export function startEndGame(storage, onEnd) {
  let endedAt = -Infinity;

  function open() {
    const game = loadGame(storage);
    if (!game) {
      onEnd(false);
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
    onEnd(true);
  }

  document.getElementById('play-end').addEventListener('click', open);
  document.getElementById('end-cancel').addEventListener('click', closeEndDialog);
  choices.addEventListener('change', () => showError(''));
  form.addEventListener('submit', finish);
  // The links appear where the dialog's button was, so a double tap there would skip the result.
  resultSection.addEventListener('click', (event) => {
    if (performance.now() - endedAt < DOUBLE_TAP_MS) {
      event.preventDefault();
    }
  });
}
