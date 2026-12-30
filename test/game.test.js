import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, loadGame, moveItem, playerCountProblem, saveGame } from '../js/logic/game.js';

function fakeStorage() {
  const items = new Map();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
  };
}

function somePlayers(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: `id-${i}`,
    name: `Player ${i}`,
    color: '#d62f2f',
    emoji: '🦊',
  }));
}

test('allows 2 to 4 players and explains other counts', () => {
  for (const count of [2, 3, 4]) {
    assert.equal(playerCountProblem(count), '');
  }
  assert.match(playerCountProblem(0), /at least 2/);
  assert.match(playerCountProblem(1), /at least 2/);
  assert.match(playerCountProblem(5), /at most 4.*Uncheck 1 /);
  assert.match(playerCountProblem(6), /at most 4.*Uncheck 2 /);
});

test('moves an item up and down without changing the original', () => {
  const items = ['a', 'b', 'c'];
  assert.deepEqual(moveItem(items, 2, -1), ['a', 'c', 'b']);
  assert.deepEqual(moveItem(items, 0, 1), ['b', 'a', 'c']);
  assert.deepEqual(items, ['a', 'b', 'c']);
});

test('keeps the order when an item would leave the list', () => {
  const items = ['a', 'b'];
  assert.deepEqual(moveItem(items, 0, -1), items);
  assert.deepEqual(moveItem(items, 1, 1), items);
});

test('creates a game with the players in turn order and the first to play', () => {
  const [a, b, c] = somePlayers(3);
  const { game, error } = createGame([c, a, b], new Date('2026-12-30T18:00:00Z'));
  assert.equal(error, undefined);
  assert.deepEqual(game, {
    startedAt: '2026-12-30T18:00:00.000Z',
    players: [c, a, b],
    turns: [],
    currentPlayerId: c.id,
  });
});

test('copies only the id, name, color and emoji of each player', () => {
  const players = somePlayers(2).map((player) => ({ ...player, extra: true }));
  const { game } = createGame(players);
  players[0].name = 'Changed';
  assert.deepEqual(game.players, somePlayers(2));
});

test('refuses to create a game with too few or too many players', () => {
  for (const count of [0, 1, 5]) {
    const result = createGame(somePlayers(count));
    assert.equal(result.game, undefined);
    assert.equal(result.error, playerCountProblem(count));
  }
});

test('loads the saved game', () => {
  const storage = fakeStorage();
  const { game } = createGame(somePlayers(4));
  assert.equal(saveGame(storage, game), true);
  assert.deepEqual(loadGame(storage), game);
});

test('has no game without usable saved data', () => {
  assert.equal(loadGame(fakeStorage()), null);
  assert.equal(loadGame(null), null);
  const storage = fakeStorage();
  for (const value of [null, 'text', [], { players: [] }]) {
    saveGame(storage, value);
    assert.equal(loadGame(storage), null);
  }
});
