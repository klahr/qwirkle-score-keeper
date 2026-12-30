import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COLORS,
  EMOJIS,
  addPlayer,
  defaultLook,
  loadPlayers,
  removePlayer,
  savePlayers,
} from '../js/logic/players.js';

const look = { color: COLORS[0].value, emoji: EMOJIS[0].value };

function fakeStorage() {
  const items = new Map();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
  };
}

function addMany(count) {
  let players = [];
  for (let i = 0; i < count; i++) {
    players = addPlayer(players, { name: `Player ${i}`, ...defaultLook(players) }).players;
  }
  return players;
}

test('adds a player last, with a trimmed name', () => {
  const before = addMany(1);
  const { players, error } = addPlayer(before, { name: '  Anna Lisa \n', ...look });
  assert.equal(error, undefined);
  assert.equal(before.length, 1);
  assert.equal(players.length, 2);
  const { id, ...rest } = players[1];
  assert.match(id, /^[0-9a-f]{32}$/);
  assert.deepEqual(rest, { name: 'Anna Lisa', ...look });
});

test('rejects empty names with a message', () => {
  for (const name of ['', '   ', '\t\n']) {
    const result = addPlayer([], { name, ...look });
    assert.equal(result.players, undefined);
    assert.match(result.error, /name/);
  }
});

test('gives players with the same name different ids', () => {
  const first = addPlayer([], { name: 'Kim', ...look }).players;
  const both = addPlayer(first, { name: 'Kim', ...look }).players;
  assert.equal(both[0].id, first[0].id);
  assert.notEqual(both[0].id, both[1].id);
});

test('removes only the player with the id', () => {
  const players = addMany(3);
  assert.deepEqual(removePlayer(players, players[1].id), [players[0], players[2]]);
  assert.deepEqual(removePlayer(players, 'unknown'), players);
});

test('default colors and emojis differ until the palette runs out', () => {
  const colors = addMany(COLORS.length).map((player) => player.color);
  assert.equal(new Set(colors).size, COLORS.length);
  const emojis = addMany(EMOJIS.length).map((player) => player.emoji);
  assert.equal(new Set(emojis).size, EMOJIS.length);
});

test('defaults reuse a removed look, and the least used when all are taken', () => {
  const players = addMany(COLORS.length);
  assert.equal(defaultLook(removePlayer(players, players[4].id)).color, players[4].color);
  assert.equal(defaultLook(players).color, COLORS[0].value);
  assert.equal(defaultLook(addMany(COLORS.length + 1)).color, COLORS[1].value);
});

test('loads the saved players with the same ids', () => {
  const storage = fakeStorage();
  const players = addMany(2);
  assert.equal(savePlayers(storage, players), true);
  assert.deepEqual(loadPlayers(storage), players);
});

test('starts empty without usable saved players', () => {
  assert.deepEqual(loadPlayers(fakeStorage()), []);
  assert.deepEqual(loadPlayers(null), []);
  const storage = fakeStorage();
  savePlayers(storage, { not: 'a list' });
  assert.deepEqual(loadPlayers(storage), []);
});
