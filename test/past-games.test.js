import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPastGames, newestFirst, rankPlayers, winnerMessage } from '../js/logic/past-games.js';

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
