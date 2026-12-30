import { WENT_OUT_BONUS } from './game.js';

// Returns one { player, values } per player: values[0] is 0 and values[n] is the
// player's total after n turns by anyone, so all lines share the same turns.
// In a finished game the last value includes the bonus, so the lines end at the final scores.
export function scoreSeries(game) {
  return game.players.map((player) => {
    const values = [0];
    for (const { playerId, score } of game.turns) {
      values.push(values.at(-1) + (playerId === player.id ? score : 0));
    }
    if (player.id === game.wentOutId) {
      values[values.length - 1] += WENT_OUT_BONUS;
    }
    return { player, values };
  });
}

// Returns the values up to a point in the game, which can be partway through a turn: 1.5 is halfway through turn 2.
export function valuesUntil(values, turn) {
  const played = Math.floor(turn);
  const until = values.slice(0, played + 1);
  if (turn > played) {
    until.push(values[played] + (values[played + 1] - values[played]) * (turn - played));
  }
  return until;
}

// Whole, evenly spaced axis values from 0 up to at most max, with at most maxSteps steps.
export function axisTicks(max, maxSteps) {
  const roughStep = Math.max(1, max / maxSteps);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = [1, 2, 5, 10]
    .map((factor) => factor * magnitude)
    .find((candidate) => candidate >= roughStep);
  return Array.from({ length: Math.floor(max / step) + 1 }, (_, index) => index * step);
}

// Moves label centers (0 to 100) at least gap apart, keeping their order and staying
// inside the range. Returns them in the order they were given.
export function spreadLabels(centers, gap) {
  const order = centers.map((_, index) => index).sort((a, b) => centers[a] - centers[b]);
  const spread = [...centers];
  let lowest = gap / 2;
  for (const index of order) {
    spread[index] = Math.max(spread[index], lowest);
    lowest = spread[index] + gap;
  }
  let highest = 100 - gap / 2;
  for (const index of order.reverse()) {
    spread[index] = Math.min(spread[index], highest);
    highest = spread[index] - gap;
  }
  return spread;
}
