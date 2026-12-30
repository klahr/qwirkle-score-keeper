import { WENT_OUT_BONUS } from './game.js';

// How many turn numbers on each side count towards a turn number's typical score.
const TYPICAL_REACH = 2;
// Turn numbers that fewer earlier games reached use the overall average instead.
const MIN_TYPICAL_GAMES = 3;

// Returns one { player, points } per player. Each point is their total after a turn, as { turn, total } where turn
// counts everyone's turns. They start at 0, have a point for each of the player's own turns and end at the latest turn.
// In a finished game the last point includes the bonus, so the lines end at the final scores.
export function scoreSeries(game) {
  const turnCount = game.turns.length;
  return game.players.map((player) => {
    const points = [{ turn: 0, total: 0 }];
    game.turns.forEach(({ playerId, score }, index) => {
      if (playerId === player.id) {
        points.push({ turn: index + 1, total: points.at(-1).total + score });
      }
    });
    const { turn, total } = points.at(-1);
    const bonus = player.id === game.wentOutId ? WENT_OUT_BONUS : 0;
    if (bonus && turn < turnCount - 1) {
      // Level until the last turn, so the bonus only shows there.
      points.push({ turn: turnCount - 1, total });
    }
    if (turn < turnCount) {
      points.push({ turn: turnCount, total: total + bonus });
    } else {
      points.at(-1).total += bonus;
    }
    return { player, points };
  });
}

function average(scores) {
  return scores.reduce((total, score) => total + score, 0) / scores.length;
}

// Returns the typical score for a player's 1st turn, 2nd turn and so on, up to count, from each earlier game's turns.
function typicalScores(games, count) {
  const scoresByNumber = [];
  const gamesByNumber = [];
  for (const turns of games) {
    const played = new Map();
    for (const { playerId, score } of turns) {
      const index = played.get(playerId) ?? 0;
      played.set(playerId, index + 1);
      (scoresByNumber[index] ??= []).push(score);
    }
    for (let index = 0; index < Math.max(...played.values()); index += 1) {
      gamesByNumber[index] = (gamesByNumber[index] ?? 0) + 1;
    }
  }
  const overall = average(scoresByNumber.flat());
  return Array.from({ length: count }, (_, index) => (
    gamesByNumber[index] >= MIN_TYPICAL_GAMES
      ? average(scoresByNumber.slice(Math.max(0, index - TYPICAL_REACH), index + TYPICAL_REACH + 1).flat())
      : overall
  ));
}

// Returns the total an average player from earlier games would have after each turn, as points like in scoreSeries,
// or null without earlier turns. The turns are spread over this game's players, so games of all sizes can be compared.
export function averagePoints(game, pastGames) {
  // A finished game is in past games itself. Games finished before the turns were saved have none.
  const games = pastGames
    .filter(({ startedAt, turns }) => startedAt !== game.startedAt && turns?.length > 0)
    .map(({ turns }) => turns);
  if (games.length === 0) {
    return null;
  }
  const playerCount = game.players.length;
  const typical = typicalScores(games, Math.ceil(game.turns.length / playerCount));
  const points = [{ turn: 0, total: 0 }];
  for (let turn = 1; turn <= game.turns.length; turn += 1) {
    // Each turn by anyone is an equal part of the average player's own turn.
    const score = typical[Math.ceil(turn / playerCount) - 1] / playerCount;
    points.push({ turn, total: points.at(-1).total + score });
  }
  return points;
}

// The slope of the curve at each point. Limited by the slopes on both sides (Steffen's method), so the curve is
// level where the total stops rising and never leaves the range between two points.
function curveSlopes(points) {
  const widths = points.slice(1).map(({ turn }, index) => turn - points[index].turn);
  const slopes = points.slice(1).map(({ total }, index) => (total - points[index].total) / widths[index]);
  if (slopes.length === 1) {
    return [slopes[0], slopes[0]];
  }
  const inner = slopes.slice(1).map((after, index) => {
    const before = slopes[index];
    if (before * after <= 0) {
      return 0;
    }
    const middle = (before * widths[index + 1] + after * widths[index]) / (widths[index] + widths[index + 1]);
    return Math.sign(middle) * Math.min(2 * Math.abs(before), 2 * Math.abs(after), Math.abs(middle));
  });
  return [(3 * slopes[0] - inner[0]) / 2, ...inner, (3 * slopes.at(-1) - inner.at(-1)) / 2];
}

// Returns a smooth curve through the points that never dips or overshoots between them. It is a list of cubic
// Bézier segments, each [start, control, control, end]. A single point gives one segment without length.
export function smoothCurve(points) {
  if (points.length === 1) {
    return [Array(4).fill(points[0])];
  }
  const slopes = curveSlopes(points);
  return points.slice(1).map((end, index) => {
    const start = points[index];
    // Controls a third of the way in make the turn advance evenly along the segment, which curveUntil relies on.
    const third = (end.turn - start.turn) / 3;
    return [
      start,
      { turn: start.turn + third, total: start.total + slopes[index] * third },
      { turn: end.turn - third, total: end.total - slopes[index + 1] * third },
      end,
    ];
  });
}

function pointBetween(from, to, progress) {
  return {
    turn: from.turn * (1 - progress) + to.turn * progress,
    total: from.total * (1 - progress) + to.total * progress,
  };
}

// Returns the curve up to a point in the game, which can be partway through a turn: 1.5 is halfway through turn 2.
export function curveUntil(curve, turn) {
  const index = curve.findIndex(([, , , end]) => end.turn >= turn);
  const [start, control1, control2, end] = curve[index];
  const progress = end.turn > start.turn ? (turn - start.turn) / (end.turn - start.turn) : 1;
  // Splits the segment with De Casteljau's algorithm, so the part keeps the shape of the whole.
  const a = pointBetween(start, control1, progress);
  const b = pointBetween(control1, control2, progress);
  const c = pointBetween(control2, end, progress);
  const ab = pointBetween(a, b, progress);
  const bc = pointBetween(b, c, progress);
  return [...curve.slice(0, index), [start, a, ab, pointBetween(ab, bc, progress)]];
}

// Returns the curve partway (0 to 1) from how it was before the latest turn to how it is after it.
export function curveBetween(before, after, progress) {
  // A segment the latest turn added grows out of the old end.
  const oldEnd = Array(4).fill(before.at(-1)[3]);
  return after.map((segment, index) => (
    segment.map((point, part) => pointBetween((before[index] ?? oldEnd)[part], point, progress))
  ));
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
