import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, deleteTurn, editTurn, finalResult, groupRounds, playerTotal, recordTurn, setCurrentPlayer } from '../js/logic/game.js';
import { averagePoints, axisTicks, curveBetween, curveUntil, scoreSeries, smoothCurve, spreadLabels } from '../js/logic/graph.js';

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

// Points are written as [round, total].
function points(...pairs) {
  return pairs.map(([round, total]) => ({ round, total }));
}

function pairs(line) {
  return line.map(({ round, total }) => [round, total]);
}

function playerPoints(game) {
  return scoreSeries(game).map((line) => pairs(line.points));
}

// A past game where each player in turn scores the next of the scores.
function pastGame(startedAt, playerCount, ...scores) {
  return { startedAt, turns: scores.map((score, index) => ({ playerId: `id-${index % playerCount}`, score })) };
}

function averageTotals(game, pastGames) {
  return averagePoints(game, pastGames).map(({ total }) => Number(total.toFixed(6)));
}

function totalAt(curve, round) {
  return curveUntil(curve, round).at(-1).at(-1).total;
}

test('starts every player at 0 before the first round', () => {
  const game = newGame(3);
  assert.deepEqual(playerPoints(game), [[[0, 0]], [[0, 0]], [[0, 0]]]);
  assert.deepEqual(scoreSeries(game).map(({ player }) => player), game.players);
});

test('has a point for each round, also for swaps, and is level until the player has had their turn', () => {
  const game = play(newGame(2), 5, 3, 0);
  assert.deepEqual(playerPoints(game), [
    [[0, 0], [1, 5], [2, 5]],
    [[0, 0], [1, 3], [2, 3]],
  ]);
  // The rest of the round changes its point instead of adding one.
  assert.deepEqual(playerPoints(play(game, 12)), [
    [[0, 0], [1, 5], [2, 5]],
    [[0, 0], [1, 3], [2, 15]],
  ]);
});

test('follows who actually played when the turn order is overridden', () => {
  let game = play(newGame(3), 4);
  game = play(setCurrentPlayer(game, 'id-2'), 6);
  game = play(setCurrentPlayer(game, 'id-2'), 7);
  assert.deepEqual(playerPoints(game), [
    [[0, 0], [1, 4], [2, 4]],
    [[0, 0], [1, 0], [2, 0]],
    [[0, 0], [1, 6], [2, 13]],
  ]);
});

test('an edited turn changes the totals from that round on', () => {
  const game = play(newGame(2), 5, 3, 2);
  assert.deepEqual(playerPoints(editTurn(game, game.turns[0].id, 10)), [
    [[0, 0], [1, 10], [2, 12]],
    [[0, 0], [1, 3], [2, 3]],
  ]);
});

test('a deleted turn is left out, also when it is the only one', () => {
  const game = play(newGame(2), 5, 3, 2);
  assert.deepEqual(playerPoints(deleteTurn(game, game.turns[0].id)), [
    [[0, 0], [1, 2]],
    [[0, 0], [1, 3]],
  ]);
  const single = play(newGame(2), 5);
  assert.deepEqual(playerPoints(deleteTurn(single, single.turns[0].id)), [[[0, 0]], [[0, 0]]]);
});

test('ends at the players’ totals in a long game', () => {
  const game = play(newGame(4), ...Array.from({ length: 70 }, (_, i) => i % 13));
  for (const { player, points: line } of scoreSeries(game)) {
    assert.deepEqual(line.at(-1), { round: 18, total: playerTotal(game, player.id) });
  }
});

test('the bonus is part of the last round, whoever took the last turn', () => {
  const game = play(newGame(2), 5, 3, 2);
  const finished = finalResult(game, 'id-0');
  assert.deepEqual(playerPoints(finished), [
    [[0, 0], [1, 5], [2, 13]],
    [[0, 0], [1, 3], [2, 3]],
  ]);
  assert.deepEqual(playerPoints(finished).map((line) => line.at(-1)[1]), finished.players.map(({ score }) => score));
  assert.deepEqual(playerPoints(finalResult(game, 'id-1'))[1], [[0, 0], [1, 3], [2, 9]]);
});

test('the average follows the typical score for each of a player’s turns', () => {
  const game = play(newGame(2), ...Array(12).fill(1));
  const scores = [2, 4, 6, 8, 10, 12];
  // Both players score the same in each round, in three games.
  const pastGames = ['a', 'b', 'c'].map((id) => pastGame(id, 2, ...scores.flatMap((score) => [score, score])));
  // The typical scores are 4 (turns 1-3), 5 (1-4), 6 (1-5), 8 (2-6), 9 (3-6) and 10 (4-6).
  assert.deepEqual(averageTotals(game, pastGames), [0, 4, 9, 15, 23, 32, 42]);
});

test('the typical score counts every recorded turn equally', () => {
  const pastGames = [pastGame('a', 1, 0, 0, 0), pastGame('b', 1, 10), pastGame('c', 1, 10)];
  assert.deepEqual(averageTotals(play(newGame(2), 1, 1), pastGames), [0, 4]);
});

test('the average counts earlier turns by who played them', () => {
  const turns = [['x', 1], ['x', 5], ['y', 1], ['x', 9], ['x', 13], ['y', 5]]
    .map(([playerId, score]) => ({ playerId, score }));
  const pastGames = ['a', 'b', 'c'].map((startedAt) => ({ startedAt, turns }));
  // Turn 1 has the scores 1, 5, 9, 1 and 5. Turn 2 also has 13.
  const [, first, second] = averageTotals(play(newGame(2), 1, 1, 1, 1), pastGames);
  assert.equal(first, 4.2);
  assert.equal(second, 9.866667);
});

test('the average uses the overall average where fewer than 3 games reached a turn', () => {
  const pastGames = [pastGame('a', 1, 3, 3, 9, 9), pastGame('b', 1, 3, 3), pastGame('c', 1, 3)];
  // The overall average is 33 / 7. Only turn 1 is reached by 3 games, and is typically 24 / 6.
  const totals = averageTotals(play(newGame(2), 1, 1, 1, 1, 1, 1), pastGames);
  assert.deepEqual(totals.slice(1), [4, 4 + 33 / 7, 4 + 66 / 7].map((total) => Number(total.toFixed(6))));
});

test('the average is straight with fewer than 3 earlier games with turns', () => {
  const game = { ...play(newGame(2), 5, 3, 2), startedAt: 'now' };
  const pastGames = [
    pastGame('a', 1, 10, 0, 5),
    // Saved before the turns were kept.
    { startedAt: 'b' },
    pastGame('c', 1, 9),
  ];
  assert.deepEqual(averageTotals(game, pastGames), [0, 6, 9]);
  // The game itself doesn't count once it is finished.
  assert.deepEqual(averageTotals(game, [...pastGames, { startedAt: 'now', turns: game.turns }]), [0, 6, 9]);
});

test('the average is the same after as many turns each in games of different sizes', () => {
  const pastGames = [
    pastGame('a', 2, 2, 4, 6, 8, 10, 12),
    pastGame('b', 3, 1, 3, 5, 7, 9, 11),
    pastGame('c', 4, 8, 6, 4, 2, 3, 5, 7, 9),
  ];
  const [two, four] = [2, 4].map((count) => averageTotals(play(newGame(count), ...Array(count * 3).fill(1)), pastGames));
  assert.equal(two.length, 4);
  assert.deepEqual(two, four);
  // Partway through a round the average player has had part of a turn.
  const [partOfTwo, partOfFour] = [2, 4].map((count) => averageTotals(play(newGame(count), ...Array(count / 2).fill(1)), pastGames));
  assert.deepEqual(partOfTwo, [0, two[1] / 2]);
  assert.deepEqual(partOfFour, partOfTwo);
});

test('there is no average without turns from earlier games', () => {
  const game = play(newGame(2), 5);
  assert.equal(averagePoints(game, []), null);
  assert.equal(averagePoints(game, [{ startedAt: 'b' }, { startedAt: 'c', turns: [] }]), null);
});

test('a curve passes through its points without dipping or overshooting', () => {
  const lines = [
    points([0, 0], [1, 5]),
    points([0, 0], [1, 0], [2, 30], [3, 30], [4, 31]),
    points([0, 0], [3, 12], [4, 13], [9, 13], [10, 60], [14, 61], [15, 61]),
    ...scoreSeries(play(newGame(4), ...Array.from({ length: 70 }, (_, i) => (i * 7) % 13))).map((line) => line.points),
  ];
  for (const line of lines) {
    const curve = smoothCurve(line);
    line.forEach(({ round, total }) => assert.equal(totalAt(curve, round), total));
    line.slice(1).forEach((end, index) => {
      const start = line[index];
      let last = start.total;
      for (let step = 1; step <= 50; step += 1) {
        const total = totalAt(curve, start.round + ((end.round - start.round) * step) / 50);
        assert.ok(total >= last - 1e-9 && total <= end.total + 1e-9, `${total} after ${last}, before ${end.total}`);
        last = total;
      }
    });
  }
});

test('a curve through points on a straight line is straight', () => {
  const curve = smoothCurve(points([0, 0], [1, 3], [2, 6], [4, 12]));
  assert.equal(totalAt(curve, 0.5), 1.5);
  assert.equal(totalAt(curve, 3), 9);
});

test('gives the curve up to a point in the game, keeping its shape', () => {
  const curve = smoothCurve(points([0, 0], [2, 4], [3, 10]));
  assert.deepEqual(curveUntil(curve, 3), curve);
  assert.deepEqual(curveUntil(curve, 2), curve.slice(0, 1));
  assert.deepEqual(curveUntil(curve, 0), [points([0, 0], [0, 0], [0, 0], [0, 0])]);
  const until = curveUntil(curve, 1.5);
  assert.equal(until.at(-1).at(-1).round, 1.5);
  assert.ok(Math.abs(totalAt(until, 0.7) - totalAt(curve, 0.7)) < 1e-9);
});

test('a new turn changes every curve from exactly its old shape to its new one', () => {
  // The players take turns, and then the same player plays twice.
  let game = newGame(3);
  for (const score of [4, 6, 0, 7, 12]) {
    const before = scoreSeries(game).map((line) => smoothCurve(line.points));
    const next = play(game.turns.length === 4 ? setCurrentPlayer(game, 'id-0') : game, score);
    scoreSeries(next).forEach((line, index) => {
      const after = smoothCurve(line.points);
      const start = curveBetween(before[index], after, 0);
      assert.deepEqual(start.slice(0, before[index].length), before[index]);
      assert.deepEqual(start.at(-1).at(-1), before[index].at(-1).at(-1));
      assert.deepEqual(curveBetween(before[index], after, 1), after);
      // All lines end at the same place on the way: halfway into a new round, or at the round that goes on.
      const ends = (groupRounds(game.turns).length + groupRounds(next.turns).length) / 2;
      assert.equal(curveBetween(before[index], after, 0.5).at(-1).at(-1).round, ends);
    });
    game = next;
  }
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
