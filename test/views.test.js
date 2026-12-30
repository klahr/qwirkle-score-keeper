import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VIEWS, viewFromHash } from '../js/logic/views.js';

test('finds each view from its hash', () => {
  for (const name of VIEWS) {
    assert.equal(viewFromHash(`#${name}`), name);
  }
});

test('falls back to the first view for an empty or unknown hash', () => {
  assert.equal(viewFromHash(''), 'players');
  assert.equal(viewFromHash('#nope'), 'players');
});
