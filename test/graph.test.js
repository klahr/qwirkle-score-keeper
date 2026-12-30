import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, deleteTurn, editTurn, finalResult, playerTotal, recordTurn, setCurrentPlayer } from '../js/logic/game.js';
import { averageValues, axisTicks, scoreSeries, spreadLabels, valuesUntil } from '../js/logic/graph.js';

function newGame(count) {
  const players = Array.from({ length: count }, (_, i) => ({
    id: `id-${i}`,
    name: `Player ${i}`,
    color: '#d62f2f',
    emoji: '🦊',
  }));
  return createGame(players).game;
}

function play(game, ...scores) {
  return scores.reduce(recordTurn, game);
}

function values(game) {
  return scoreSeries(game).map((line) => line.values);
}

test('starts every player at 0 before the first turn', () => {
  const game = newGame(3);
  assert.deepEqual(values(game), [[0], [0], [0]]);
  assert.deepEqual(scoreSeries(game).map(({ player }) => player), game.players);
});

test('adds up each score and stays level on other turns and swaps', () => {
  assert.deepEqual(values(play(newGame(2), 5, 3, 0, 12)), [
    [0, 5, 5, 5, 5],
    [0, 0, 3, 3, 15],
  ]);
});

test('follows who actually played when the turn order is overridden', () => {
  let game = play(newGame(3), 4);
  game = play(setCurrentPlayer(game, 'id-2'), 6);
  game = play(setCurrentPlayer(game, 'id-2'), 7);
  assert.deepEqual(values(game), [
    [0, 4, 4, 4],
    [0, 0, 0, 0],
    [0, 0, 6, 13],
  ]);
});

test('an edited turn changes the totals from that turn on', () => {
  const game = play(newGame(2), 5, 3, 2);
  assert.deepEqual(values(editTurn(game, game.turns[0].id, 10)), [
    [0, 10, 10, 12],
    [0, 0, 3, 3],
  ]);
});

test('a deleted turn is left out, also when it is the only one', () => {
  const game = play(newGame(2), 5, 3, 2);
  assert.deepEqual(values(deleteTurn(game, game.turns[0].id)), [
    [0, 0, 2],
    [0, 3, 3],
  ]);
  const single = play(newGame(2), 5);
  assert.deepEqual(values(deleteTurn(single, single.turns[0].id)), [[0], [0]]);
});

test('ends at the players’ totals in a long game', () => {
  const game = play(newGame(4), ...Array.from({ length: 70 }, (_, i) => i % 13));
  for (const { player, values: line } of scoreSeries(game)) {
    assert.equal(line.length, 71);
    assert.equal(line.at(-1), playerTotal(game, player.id));
  }
});

test('a finished game ends at the final scores, with the bonus on the last turn', () => {
  const finished = finalResult(play(newGame(2), 5, 3, 2), 'id-1');
  assert.deepEqual(values(finished), [
    [0, 5, 5, 7],
    [0, 0, 3, 9],
  ]);
  assert.deepEqual(values(finished).map((line) => line.at(-1)), finished.players.map(({ score }) => score));
});

test('the average follows the average turn in earlier games, shared by the players', () => {
  const game = { ...play(newGame(2), 5, 3, 2), startedAt: 'now' };
  const pastGames = [
    { startedAt: 'a', turns: [{ score: 10 }, { score: 0 }, { score: 5 }] },
    // Saved before the turns were kept.
    { startedAt: 'b' },
    { startedAt: 'c', turns: [{ score: 9 }] },
  ];
  assert.deepEqual(averageValues(game, pastGames), [0, 3, 6, 9]);
  // The game itself doesn't count once it is finished.
  assert.deepEqual(averageValues(game, [...pastGames, { startedAt: 'now', turns: game.turns }]), [0, 3, 6, 9]);
});

test('there is no average without turns from earlier games', () => {
  const game = play(newGame(2), 5);
  assert.equal(averageValues(game, []), null);
  assert.equal(averageValues(game, [{ startedAt: 'b' }, { startedAt: 'c', turns: [] }]), null);
});

test('gives the values up to a point in the game, also partway through a turn', () => {
  assert.deepEqual(valuesUntil([0, 4, 10], 0), [0]);
  assert.deepEqual(valuesUntil([0, 4, 10], 0.5), [0, 2]);
  assert.deepEqual(valuesUntil([0, 4, 10], 1), [0, 4]);
  assert.deepEqual(valuesUntil([0, 4, 10], 1.5), [0, 4, 7]);
  assert.deepEqual(valuesUntil([0, 4, 10], 2), [0, 4, 10]);
});

test('axis ticks are round whole numbers within the range', () => {
  assert.deepEqual(axisTicks(1, 5), [0, 1]);
  assert.deepEqual(axisTicks(10, 4), [0, 5, 10]);
  assert.deepEqual(axisTicks(64, 5), [0, 20, 40, 60]);
  assert.deepEqual(axisTicks(187, 4), [0, 50, 100, 150]);
});

test('labels that would overlap are moved apart in order and stay inside', () => {
  assert.deepEqual(spreadLabels([20, 80], 10), [20, 80]);
  assert.deepEqual(spreadLabels([52, 50], 10), [60, 50]);
  assert.deepEqual(spreadLabels([100, 100, 100], 10), [75, 85, 95]);
  assert.deepEqual(spreadLabels([0, 0], 10), [5, 15]);
});
