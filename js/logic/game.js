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

// Returns null when there is no usable unfinished game.
export function loadGame(storage) {
  const game = load(storage, KEY, null);
  return Array.isArray(game?.players) && Array.isArray(game.turns) ? game : null;
}

export function saveGame(storage, game) {
  return save(storage, KEY, game);
}
