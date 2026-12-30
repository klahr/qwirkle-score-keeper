import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPastGames, newestFirst, playerStats, rankPlayers, winnerMessage } from '../js/logic/past-games.js';

test('ranks by score and gives equal scores the same rank', () => {
  const players = [{ id: 'a', score: 4 }, { id: 'b', score: 9 }, { id: 'c', score: 9 }];
  assert.deepEqual(rankPlayers(players), [
    { id: 'b', score: 9, rank: 1 },
    { id: 'c', score: 9, rank: 1 },
    { id: 'a', score: 4, rank: 3 },
  ]);
  assert.equal(players[0].id, 'a');
});

test('has no past games when none are saved or the data is not a list', () => {
  assert.deepEqual(loadPastGames({ getItem: () => null }), []);
  assert.deepEqual(loadPastGames({ getItem: () => '{}' }), []);
});

test('sorts games by when they finished, newest first', () => {
  const games = [
    { startedAt: 'a', finishedAt: '2026-03-01T10:00:00.000Z' },
    { startedAt: 'b', finishedAt: '2026-12-24T10:00:00.000Z' },
    { startedAt: 'c', finishedAt: '2025-12-31T10:00:00.000Z' },
    { startedAt: 'd', finishedAt: '2026-03-01T10:00:00.000Z' },
  ];
  assert.deepEqual(newestFirst(games).map(({ startedAt }) => startedAt), ['b', 'd', 'a', 'c']);
  assert.equal(games[0].startedAt, 'a');
});

test('names the winner, or everyone who shares the win', () => {
  const players = [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Bo' }, { id: 'c', name: 'Cy' }];
  assert.equal(winnerMessage({ players, winnerIds: ['b'] }), '🏆 Bo wins!');
  assert.equal(winnerMessage({ players, winnerIds: ['a', 'c'] }), '🏆 Ada and Cy share the win!');
  assert.equal(winnerMessage({ players, winnerIds: ['a', 'b', 'c'] }), '🏆 Ada, Bo, and Cy share the win!');
});

test('compares players across games, most wins first and then highest average', () => {
  const look = { color: '#000', emoji: '🦊' };
  const games = [
    {
      finishedAt: '2026-01-01T10:00:00.000Z',
      players: [{ id: 'a', name: 'Ada', ...look, score: 90 }, { id: 'b', name: 'Bo', ...look, score: 90 }],
      winnerIds: ['a', 'b'],
    },
    {
      finishedAt: '2026-01-02T10:00:00.000Z',
      players: [
        { id: 'a', name: 'Ada L', ...look, score: 101 },
        { id: 'b', name: 'Bo', ...look, score: 120 },
        { id: 'c', name: 'Cy', ...look, score: 50 },
        { id: 'd', name: 'Di', ...look, score: 60 },
      ],
      winnerIds: ['b'],
    },
  ];
  assert.deepEqual(playerStats(games), [
    { id: 'b', name: 'Bo', ...look, games: 2, wins: 2, best: 120, average: 105 },
    { id: 'a', name: 'Ada L', ...look, games: 2, wins: 1, best: 101, average: 95.5 },
    { id: 'd', name: 'Di', ...look, games: 1, wins: 0, best: 60, average: 60 },
    { id: 'c', name: 'Cy', ...look, games: 1, wins: 0, best: 50, average: 50 },
  ]);
});

test('has no one to compare without games', () => {
  assert.deepEqual(playerStats([]), []);
});
