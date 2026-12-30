import { createId } from './id.js';
import { load, save } from './storage.js';

const KEY = 'unfinished-game';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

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

export function currentPlayer(game) {
  return game.players.find(({ id }) => id === game.currentPlayerId);
}

// Returns null when there is no usable unfinished game.
export function loadGame(storage) {
  const game = load(storage, KEY, null);
  return Array.isArray(game?.players) && Array.isArray(game.turns) ? game : null;
}

export function saveGame(storage, game) {
  return save(storage, KEY, game);
}
