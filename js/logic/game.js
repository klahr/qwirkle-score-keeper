import { createId } from './id.js';
import { loadPastGames, savePastGames } from './past-games.js';
import { load, remove, save } from './storage.js';

const KEY = 'unfinished-game';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const WENT_OUT_BONUS = 6;

// A player's form is the average of this many of their latest turns...
const FORM_TURNS = 3;
// ...and is high or low when it is this far above or below the average turn in the game.
const FORM_MARGIN = 0.25;

// Why a game can't start with this many players, or an empty string when it can.
export function playerCountProblem(count) {
  if (count < MIN_PLAYERS) {
    return `Choose at least ${MIN_PLAYERS} players to start.`;
  }
  if (count > MAX_PLAYERS) {
    return `Qwirkle is for at most ${MAX_PLAYERS} players. Uncheck ${count - MAX_PLAYERS} to start.`;
  }
  return '';
}

// Moves an item by offset places; returns an equal list when it would leave the list.
export function moveItem(items, index, offset) {
  const target = index + offset;
  const moved = [...items];
  if (index in items && target in items) {
    moved.splice(target, 0, ...moved.splice(index, 1));
  }
  return moved;
}

// Takes the players in turn order. Returns { game }, or { error } to show the user.
export function createGame(players, startedAt = new Date()) {
  const error = playerCountProblem(players.length);
  if (error) {
    return { error };
  }
  return {
    game: {
      startedAt: startedAt.toISOString(),
      // Copies, so the game still works after a saved player is removed.
      players: players.map(({ id, name, color, emoji }) => ({ id, name, color, emoji })),
      turns: [],
      currentPlayerId: players[0].id,
    },
  };
}

// Reads a typed score of at least min. Returns { score }, or { error } to show the user.
export function parseScore(text, min = 1) {
  const trimmed = text.trim();
  const score = Number(trimmed);
  if (!/^\d+$/.test(trimmed) || score < min || !Number.isSafeInteger(score)) {
    return { error: `Enter a whole number, ${min} or higher.` };
  }
  return { score };
}

// Returns the game with a turn added for the current player and the next player up.
export function recordTurn(game, score) {
  const index = game.players.findIndex(({ id }) => id === game.currentPlayerId);
  return {
    ...game,
    turns: [...game.turns, { id: createId(), playerId: game.currentPlayerId, score }],
    currentPlayerId: game.players[(index + 1) % game.players.length].id,
  };
}

// Returns the game with this player up next, without recording a turn for anyone skipped.
export function setCurrentPlayer(game, playerId) {
  return game.players.some(({ id }) => id === playerId) ? { ...game, currentPlayerId: playerId } : game;
}

// Returns the game with this turn's score changed; whose turn it is stays the same.
export function editTurn(game, turnId, score) {
  return { ...game, turns: game.turns.map((turn) => (turn.id === turnId ? { ...turn, score } : turn)) };
}

// Returns the game without this turn. Deleting the latest turn undoes it: its player is up again.
export function deleteTurn(game, turnId) {
  const latest = game.turns.at(-1);
  return {
    ...game,
    turns: game.turns.filter(({ id }) => id !== turnId),
    currentPlayerId: latest?.id === turnId ? latest.playerId : game.currentPlayerId,
  };
}

export function playerTotal(game, playerId) {
  return game.turns
    .filter((turn) => turn.playerId === playerId)
    .reduce((total, { score }) => total + score, 0);
}

function averageScore(turns) {
  return turns.reduce((total, { score }) => total + score, 0) / turns.length;
}

// Returns 'high' or 'low' when the player's latest turns are clearly better or worse than the average turn by
// anyone in the game, or null when they are close to it or the player has had too few turns. Swaps count as 0.
export function playerForm(game, playerId) {
  const latest = game.turns.filter((turn) => turn.playerId === playerId).slice(-FORM_TURNS);
  if (latest.length < FORM_TURNS) {
    return null;
  }
  const form = averageScore(latest);
  const average = averageScore(game.turns);
  if (form > average * (1 + FORM_MARGIN)) {
    return 'high';
  }
  return form < average * (1 - FORM_MARGIN) ? 'low' : null;
}

export function currentPlayer(game) {
  return game.players.find(({ id }) => id === game.currentPlayerId);
}

// Splits the turns into rounds, in the order they were played. A new round starts when a player who already
// had a turn in the round plays again, so it also works when someone else starts or is skipped.
export function groupRounds(turns) {
  const rounds = [];
  for (const turn of turns) {
    const round = rounds.at(-1);
    if (!round || round.some(({ playerId }) => playerId === turn.playerId)) {
      rounds.push([turn]);
    } else {
      round.push(turn);
    }
  }
  return rounds;
}

// The player of the most recent turn with a score above 0, or null when nobody has scored.
export function lastScorerId(game) {
  return game.turns.findLast(({ score }) => score > 0)?.playerId ?? null;
}

// Returns the finished game to keep: final scores with the bonus, everyone with the highest score as winners,
// and the turns for the graph.
export function finalResult(game, wentOutId, finishedAt = new Date()) {
  const players = game.players.map((player) => ({
    ...player,
    score: playerTotal(game, player.id) + (player.id === wentOutId ? WENT_OUT_BONUS : 0),
  }));
  const highest = Math.max(...players.map(({ score }) => score));
  return {
    startedAt: game.startedAt,
    finishedAt: finishedAt.toISOString(),
    players,
    turns: game.turns.map(({ playerId, score }) => ({ playerId, score })),
    wentOutId,
    winnerIds: players.filter(({ score }) => score === highest).map(({ id }) => id),
  };
}

// Moves the unfinished game to past games. Does nothing when it was already moved.
// Returns false when it couldn't be saved; the game then stays unfinished.
export function finishGame(storage, wentOutId, finishedAt = new Date()) {
  const game = loadGame(storage);
  if (!game) {
    return true;
  }
  const pastGames = [...loadPastGames(storage), finalResult(game, wentOutId, finishedAt)];
  if (!savePastGames(storage, pastGames)) {
    return false;
  }
  // If this is interrupted or fails, loadGame still sees that the game is finished.
  remove(storage, KEY);
  return true;
}

// Returns null when there is no usable unfinished game.
export function loadGame(storage) {
  const game = load(storage, KEY, null);
  if (!Array.isArray(game?.players) || !Array.isArray(game.turns)) {
    return null;
  }
  // The start time identifies a game: one that is in past games is already finished.
  return loadPastGames(storage).some(({ startedAt }) => startedAt === game.startedAt) ? null : game;
}

export function saveGame(storage, game) {
  return save(storage, KEY, game);
}
