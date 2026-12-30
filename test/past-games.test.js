import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPastGames, rankPlayers } from '../js/logic/past-games.js';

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
