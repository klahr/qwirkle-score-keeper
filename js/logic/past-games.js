import { load, save } from './storage.js';

const KEY = 'past-games';

// Finished games, oldest first.
export function loadPastGames(storage) {
  const games = load(storage, KEY, []);
  return Array.isArray(games) ? games : [];
}

export function savePastGames(storage, games) {
  return save(storage, KEY, games);
}

// Returns the players with their rank, highest score first. Equal scores share a rank: 1, 1, 3.
export function rankPlayers(players) {
  return players
    .map((player) => ({ ...player, rank: 1 + players.filter(({ score }) => score > player.score).length }))
    .sort((a, b) => a.rank - b.rank);
}
