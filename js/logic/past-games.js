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

// Compares everyone who has played: games, wins, average and best score. Most wins first, then highest average.
// A shared win counts for each winner. Players look as they did in their latest game.
export function playerStats(games) {
  const stats = new Map();
  for (const { players, winnerIds } of newestFirst(games)) {
    for (const { id, name, color, emoji, score } of players) {
      const earlier = stats.get(id) ?? { id, name, color, emoji, games: 0, wins: 0, total: 0, best: score };
      stats.set(id, {
        ...earlier,
        games: earlier.games + 1,
        wins: earlier.wins + (winnerIds.includes(id) ? 1 : 0),
        total: earlier.total + score,
        best: Math.max(earlier.best, score),
      });
    }
  }
  return [...stats.values()]
    .map(({ total, ...player }) => ({ ...player, average: total / player.games }))
    .sort((a, b) => b.wins - a.wins || b.average - a.average);
}
