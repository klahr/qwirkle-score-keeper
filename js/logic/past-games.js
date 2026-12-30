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

// Returns the games with the latest finished one first.
export function newestFirst(games) {
  // Reversed first, so games finished at the same time also have the last saved one first.
  return [...games].reverse().sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt));
}

// Says who won a finished game, naming everyone who shares the win.
export function winnerMessage({ players, winnerIds }) {
  const winners = players.filter(({ id }) => winnerIds.includes(id)).map(({ name }) => name);
  const names = new Intl.ListFormat('en').format(winners);
  return winners.length > 1 ? `🏆 ${names} share the win!` : `🏆 ${names} wins!`;
}

// Returns the players with their rank, highest score first. Equal scores share a rank: 1, 1, 3.
export function rankPlayers(players) {
  return players
    .map((player) => ({ ...player, rank: 1 + players.filter(({ score }) => score > player.score).length }))
    .sort((a, b) => a.rank - b.rank);
}
