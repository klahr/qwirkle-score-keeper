import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, remove, save } from '../js/logic/storage.js';

function fakeStorage() {
  const items = new Map();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  };
}

test('loads what was saved', () => {
  const storage = fakeStorage();
  const players = [{ name: 'Åsa', emoji: '🦊' }];
  assert.equal(save(storage, 'players', players), true);
  assert.deepEqual(load(storage, 'players', []), players);
});

test('keeps falsy saved values instead of the default', () => {
  const storage = fakeStorage();
  for (const value of [0, false, '', null]) {
    save(storage, 'value', value);
    assert.equal(load(storage, 'value', 'default'), value);
  }
});

test('returns the default when data is missing', () => {
  assert.deepEqual(load(fakeStorage(), 'players', []), []);
});

test('returns the default when data is corrupt', () => {
  const storage = fakeStorage();
  save(storage, 'players', []);
  const [storedKey] = storage.items.keys();
  for (const text of ['{"name":', '', 'undefined']) {
    storage.items.set(storedKey, text);
    assert.equal(load(storage, 'players', 'default'), 'default');
  }
});

test('stores keys under the app prefix', () => {
  const storage = fakeStorage();
  save(storage, 'players', []);
  assert.deepEqual([...storage.items.keys()], ['qwirkle-score-keeper:players']);
});

test('removes what was saved', () => {
  const storage = fakeStorage();
  save(storage, 'players', []);
  assert.equal(remove(storage, 'players'), true);
  assert.equal(storage.items.size, 0);
});

test('handles storage that throws', () => {
  const fail = () => {
    throw new Error('unavailable');
  };
  const storage = { getItem: fail, setItem: fail, removeItem: fail };
  assert.equal(load(storage, 'players', 'default'), 'default');
  assert.equal(save(storage, 'players', []), false);
  assert.equal(remove(storage, 'players'), false);
});
