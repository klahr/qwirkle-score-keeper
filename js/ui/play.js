import {
  currentPlayer,
  deleteTurn,
  editTurn,
  groupRounds,
  lastTurnScore,
  loadGame,
  parseScore,
  playerTotal,
  recordTurn,
  saveGame,
  setCurrentPlayer,
} from '../logic/game.js';
import { loadPastGames } from '../logic/past-games.js';
import { load, save } from '../logic/storage.js';
import {
  animateItems,
  burst,
  countTo,
  enter,
  flip,
  flyScore,
  itemPositions,
  motionAllowed,
  pop,
  ring,
  shake,
} from './animate.js';
import { SAVE_ERROR, element, playerBadge } from './elements.js';
import { closeEndDialog, showResult, startEndGame } from './end-game.js';
import { renderGraph } from './graph.js';

const GRID_SCORES = Array.from({ length: 15 }, (_, index) => index + 1);
// Completing a line of six, a Qwirkle, gives at least this many points.
const BIG_SCORE = 12;
const SHOW_TOTALS_KEY = 'show-totals';

const heading = document.getElementById('play-heading');
// Ad blockers may block files or hide elements with "fullscreen" in their names, so the button isn’t called that.
const expandButton = document.getElementById('play-expand');
const totalsButton = document.getElementById('play-totals');
const empty = document.getElementById('play-empty');
const gameSection = document.getElementById('play-game');
const scoreboard = document.getElementById('play-players');
const grid = document.getElementById('play-scores');
const form = document.getElementById('play-custom');
const scoreInput = form.elements.score;
const swapButton = document.getElementById('play-swap');
const errorText = document.getElementById('play-error');
const status = document.getElementById('play-status');
const graph = document.getElementById('graph');
const graphEmpty = document.getElementById('graph-empty');
const historyHeading = document.getElementById('history-heading');
const historyEmpty = document.getElementById('history-empty');
const historyList = document.getElementById('history-list');
const turnDialog = document.getElementById('turn-dialog');
const turnDialogHeading = document.getElementById('turn-dialog-heading');
const turnForm = document.getElementById('turn-form');
const turnInput = turnForm.elements.score;
const turnError = document.getElementById('turn-error');

// What a player's card shows while the totals are hidden.
function lastTurnText(score) {
  if (score === null) {
    return '–';
  }
  return score === 0 ? '0' : `+${score}`;
}

function scoreboardItem(game, player, showTotals, onChoose) {
  const item = element('li', '');
  const button = element('button', 'scoreboard-player');
  const total = playerTotal(game, player.id);
  const lastScore = lastTurnScore(game, player.id);
  const lastTurn = lastScore === null ? 'no turns yet' : `last turn ${scoreText(lastScore)}`;
  const label = `${player.name}, ${showTotals ? `total ${total}` : lastTurn}`;
  button.type = 'button';
  button.append(
    playerBadge(player),
    element('span', 'scoreboard-name', player.name),
    element('span', 'scoreboard-total', showTotals ? total : lastTurnText(lastScore)),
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

function scoreText(score) {
  return score === 0 ? 'Swap / pass' : String(score);
}

function turnPlayer(game, turn) {
  return game.players.find(({ id }) => id === turn.playerId);
}

function turnItem(game, turn, onEdit, onDelete) {
  const player = turnPlayer(game, turn);
  const item = element('li', 'player turn');
  const text = element('span', 'turn-text');
  text.append(element('span', 'player-name', player.name), element('span', 'turn-score', scoreText(turn.score)));
  const buttons = [['Edit', onEdit], ['Delete', onDelete]].map(([label, action]) => {
    const button = element('button', 'button-secondary', label);
    button.type = 'button';
    button.setAttribute('aria-label', `${label} ${player.name}’s turn: ${scoreText(turn.score)}`);
    button.addEventListener('click', () => action(turn.id));
    return button;
  });
  item.dataset.itemId = turn.id;
  item.append(playerBadge(player), text, ...buttons);
  return item;
}

// The latest turn comes first, like the latest round in the list.
function roundItem(game, turns, number, onEdit, onDelete) {
  const item = element('li', '');
  const title = element('h3', 'round-heading', `Round ${number}`);
  const list = element('ol', 'round-turns');
  title.id = `round-${number}`;
  title.dataset.itemId = title.id;
  list.setAttribute('aria-labelledby', title.id);
  list.append(...turns.map((turn) => turnItem(game, turn, onEdit, onDelete)).reverse());
  item.append(title, list);
  return item;
}

function showInputError(input, text, message) {
  text.textContent = message;
  text.hidden = !message;
  input.setAttribute('aria-invalid', String(Boolean(message)));
  if (message) {
    shake(input);
  }
}

function showScoreError(message) {
  showInputError(scoreInput, errorText, message);
}

function showTurnError(message) {
  showInputError(turnInput, turnError, message);
}

async function toggleFullScreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // The browser refused; the page works the same without full screen.
  }
}

function startExpandButton() {
  // An older index.html from the browser's cache has no such button; the rest of the page must still start.
  if (!expandButton) {
    return;
  }
  // Some phone browsers, such as Safari on iPhone, may not let a page go full screen.
  expandButton.hidden = !document.fullscreenEnabled;
  expandButton.addEventListener('click', toggleFullScreen);
  // Full screen can also end without the button, with Esc or the phone's back gesture.
  document.addEventListener('fullscreenchange', () => {
    expandButton.setAttribute('aria-pressed', String(document.fullscreenElement !== null));
  });
}

export function startPlay(storage) {
  let editedTurnId = null;

  function totalsShown() {
    // An older index.html from the browser's cache has no button to show them again.
    return !totalsButton || load(storage, SHOW_TOTALS_KEY, true);
  }

  function toggleTotals() {
    status.textContent = save(storage, SHOW_TOTALS_KEY, !totalsShown()) ? '' : SAVE_ERROR;
    render();
  }

  // Shows what a change did to the drawn game. source is the control that scored a turn, if any.
  function animateChange(previous, game, showTotals, source) {
    game.players.forEach((player, index) => {
      const from = playerTotal(previous, player.id);
      const to = playerTotal(game, player.id);
      if (from !== to) {
        const card = scoreboard.children[index].firstElementChild;
        const total = card.querySelector('.scoreboard-total');
        const delay = source ? flyScore(gameSection, to - from, source, total) : 0;
        if (showTotals) {
          countTo(total, from, to, delay);
        }
        if (source) {
          pop(total, 1.3, delay);
          ring(card, player.color, delay);
          if (to - from >= BIG_SCORE) {
            burst(gameSection, card, delay);
          }
        }
      } else if (source && player.id === previous.currentPlayerId) {
        // A swap or pass changes no total.
        flip(scoreboard.children[index].querySelector('.player-badge'));
      }
    });
    if (game.currentPlayerId !== previous.currentPlayerId) {
      pop(scoreboard.querySelector('[aria-current="true"]'));
      for (const part of heading.children) {
        enter(part, 'translateX(-1rem)');
      }
    }
    for (const turn of game.turns) {
      const old = previous.turns.find(({ id }) => id === turn.id);
      if (old && old.score !== turn.score) {
        pop(historyList.querySelector(`[data-item-id="${turn.id}"] .turn-score`), 1.3);
      }
    }
  }

  // Animates only when given the game as it was before a change made here, so a reload shows it at rest.
  function render({ previous, source, celebrate = false } = {}) {
    const game = loadGame(storage);
    const animated = Boolean(previous && game) && motionAllowed();
    const oldItems = animated ? itemPositions(historyList) : null;
    // The latest result stays here until a new game starts, also after a reload.
    const pastGames = loadPastGames(storage);
    const finished = game ? undefined : pastGames.at(-1);
    showResult(finished, pastGames, celebrate);
    empty.hidden = Boolean(game || finished);
    gameSection.hidden = !game;
    const showTotals = totalsShown();
    if (totalsButton) {
      totalsButton.hidden = !game;
      totalsButton.setAttribute('aria-pressed', String(showTotals));
    }
    heading.replaceChildren(...(game ? turnHeading(currentPlayer(game)) : [finished ? 'Final result' : 'Play']));
    // The buttons are replaced, so keep the keyboard focus on the same player.
    const focused = [...scoreboard.children].findIndex((item) => item.contains(document.activeElement));
    scoreboard.setAttribute('aria-label', showTotals ? 'Players and total scores' : 'Players and last turn scores');
    scoreboard.replaceChildren(...(game?.players ?? [])
      .map((player) => scoreboardItem(game, player, showTotals, choosePlayer)));
    scoreboard.children[focused]?.firstElementChild.focus();
    const turns = game?.turns ?? [];
    // The graph would give the totals away.
    graph.hidden = turns.length === 0 || !showTotals;
    graphEmpty.hidden = !graph.hidden;
    graphEmpty.textContent = showTotals ? 'The graph starts with the first turn.' : 'Hidden together with the total scores.';
    if (!graph.hidden) {
      renderGraph(graph, game, pastGames, { previous: animated ? previous : null });
    }
    historyEmpty.hidden = turns.length > 0;
    historyList.hidden = turns.length === 0;
    historyList.replaceChildren(...groupRounds(turns)
      .map((round, index) => roundItem(game, round, index + 1, openTurn, removeTurn))
      .reverse());
    if (animated) {
      animateItems(gameSection, historyList, oldItems);
      animateChange(previous, game, showTotals, source);
    }
  }

  function open(celebrate = false) {
    turnDialog.close();
    closeEndDialog();
    scoreInput.value = '';
    showScoreError('');
    status.textContent = '';
    render({ celebrate });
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
    render({ previous: game });
  }

  function score(points, source) {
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
    render({ previous: game, source });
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
    score(points, scoreInput);
  }

  function openTurn(turnId) {
    status.textContent = '';
    const game = loadGame(storage);
    const turn = game?.turns.find(({ id }) => id === turnId);
    if (!turn) {
      render();
      return;
    }
    editedTurnId = turnId;
    turnDialogHeading.textContent = `Edit ${turnPlayer(game, turn).name}’s turn`;
    turnInput.value = turn.score;
    showTurnError('');
    turnDialog.showModal();
    turnInput.select();
  }

  function saveTurn(event) {
    event.preventDefault();
    const { score: points, error } = parseScore(turnInput.value, 0);
    if (error) {
      showTurnError(error);
      turnInput.focus();
      return;
    }
    const game = loadGame(storage);
    const turn = game?.turns.find(({ id }) => id === editedTurnId);
    if (turn) {
      if (!saveGame(storage, editTurn(game, editedTurnId, points))) {
        showTurnError(SAVE_ERROR);
        return;
      }
      status.textContent = `${turnPlayer(game, turn).name}’s turn was changed to ${scoreText(points)}.`;
    }
    turnDialog.close();
    render({ previous: game });
    // The list was replaced, so put the keyboard focus back on the edited turn.
    historyList.querySelector(`[data-item-id="${editedTurnId}"] button`)?.focus({ preventScroll: true });
  }

  function removeTurn(turnId) {
    status.textContent = '';
    const shown = loadGame(storage);
    const turn = shown?.turns.find(({ id }) => id === turnId);
    if (!turn) {
      render();
      return;
    }
    const { name } = turnPlayer(shown, turn);
    if (!confirm(`Delete ${name}’s turn (${scoreText(turn.score)})?`)) {
      return;
    }
    const next = deleteTurn(shown, turnId);
    if (!saveGame(storage, next)) {
      status.textContent = SAVE_ERROR;
      // The message is above the list, which may be scrolled far down.
      status.scrollIntoView({ block: 'center' });
      return;
    }
    status.textContent = `${name}’s turn was deleted. It’s ${currentPlayer(next).name}’s turn.`;
    render({ previous: shown });
    // The tapped button is gone, so give keyboard and screen reader users a place to continue.
    historyHeading.focus({ preventScroll: true });
  }

  grid.append(...GRID_SCORES.map((points) => {
    const button = element('button', 'button-secondary score-button', points);
    button.type = 'button';
    button.addEventListener('click', () => score(points, button));
    return button;
  }));
  form.addEventListener('submit', scoreCustom);
  swapButton.addEventListener('click', () => score(0, swapButton));
  scoreInput.addEventListener('input', () => showScoreError(''));
  turnForm.addEventListener('submit', saveTurn);
  turnInput.addEventListener('input', () => showTurnError(''));
  document.getElementById('turn-cancel').addEventListener('click', () => turnDialog.close());
  totalsButton?.addEventListener('click', toggleTotals);
  startExpandButton();
  startEndGame(storage, (celebrate) => {
    open(celebrate);
    // The result replaces the game, so start reading from its top.
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
  window.addEventListener('hashchange', () => open());
  // Another tab changed the game.
  window.addEventListener('storage', () => {
    closeEndDialog();
    render();
  });
  open();
}
