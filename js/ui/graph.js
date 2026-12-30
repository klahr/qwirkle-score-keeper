import { averagePoints, axisTicks, curveBetween, curveUntil, scoreSeries, smoothCurve, spreadLabels } from '../logic/graph.js';
import { animate } from './animate.js';
import { element, playerBadge } from './elements.js';

const SVG = 'http://www.w3.org/2000/svg';
// Room for each player's label, in percent of the graph's height. Matches .graph-label in the CSS.
const LABEL_GAP = 13;
// Keeps the axis useful while the scores are still low.
const MIN_TOP_SCORE = 10;

// Drawn like a player, in a light gray that stays behind the players' own colors.
const AVERAGE = { name: 'Average', color: 'var(--color-average)', emoji: '📊' };

const GROW_MS = 400;
const REPLAY_MS = 2500;
// Lets the ranking above the graph arrive first.
const REPLAY_DELAY_MS = 400;

const compactNumber = new Intl.NumberFormat('en', { notation: 'compact' });

// Coordinates are percentages, stretched to the size the CSS gives the drawing.
function drawing(className, paths) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.append(...paths);
  return svg;
}

function path(className, d, color) {
  const node = document.createElementNS(SVG, 'path');
  node.setAttribute('class', className);
  node.setAttribute('d', d);
  if (color) {
    node.style.stroke = color;
  }
  return node;
}

function placed(node, side, percent) {
  node.style[side] = `${percent}%`;
  return node;
}

// Where a curve ends: its last segment's end.
function tip(curve) {
  return curve.at(-1)[3];
}

// The average comes first, so the players' lines are drawn on top of it.
function graphSeries(game, pastGames) {
  const average = averagePoints(game, pastGames);
  const series = average ? [{ player: AVERAGE, points: average }, ...scoreSeries(game)] : scoreSeries(game);
  return series.map(({ player, points }) => ({ player, curve: smoothCurve(points) }));
}

function topScore(series) {
  return Math.max(MIN_TOP_SCORE, ...series.map(({ curve }) => tip(curve).total));
}

// Turns rounds and totals into coordinates, for a graph that ends at roundCount and top.
function graphScale(roundCount, top) {
  return {
    x: (round) => (round / roundCount) * 100,
    y: (total) => 100 - (total / top) * 100,
  };
}

function linePath(curve, { x, y }) {
  const at = ({ round, total }) => `${x(round)} ${y(total)}`;
  return `M${at(curve[0][0])}${curve.map(([, ...points]) => `C${points.map(at).join(' ')}`).join('')}`;
}

// A line without length, whose round ends make a dot that isn't stretched.
function dotPath({ round, total }, { x, y }) {
  return `M${x(round)} ${y(total)}h0`;
}

function leaderPath(end, labelCenter) {
  return `M0 ${end}L100 ${labelCenter}`;
}

function labelCentersFor(series, { y }) {
  return spreadLabels(series.map(({ curve }) => y(tip(curve).total)), LABEL_GAP);
}

// Calls draw with the progress from 0 to 1, now and on each frame. Stops when a redraw replaces the node.
function drawFrames(node, draw, duration, delay = 0) {
  const start = performance.now() + delay;
  function step() {
    const progress = Math.min(1, Math.max(0, (performance.now() - start) / duration));
    draw(progress);
    if (progress < 1 && node.isConnected) {
      requestAnimationFrame(step);
    }
  }
  step();
}

// Makes room for a new round by squeezing the graph from its old scale, while the latest turn changes each line from
// its old shape. The dots, leaders and labels follow the ends of the lines.
function growLatestTurn(before, series, { lines, dots, labels, leaders }) {
  const oldRoundCount = tip(before[0].curve).round;
  const roundCount = tip(series[0].curve).round;
  const oldTop = topScore(before);
  const top = topScore(series);
  const oldCenters = labelCentersFor(before, graphScale(oldRoundCount, oldTop));
  const centers = labelCentersFor(series, graphScale(roundCount, top));
  drawFrames(lines[0], (time) => {
    const progress = 1 - (1 - time) ** 3;
    const between = (from, to) => from * (1 - progress) + to * progress;
    // The first turn has no old scale to squeeze, so its lines grow from the left.
    const scale = graphScale(Math.max(1, between(oldRoundCount, roundCount)), between(oldTop, top));
    series.forEach(({ curve }, index) => {
      const shown = curveBetween(before[index].curve, curve, progress);
      const center = between(oldCenters[index], centers[index]);
      lines[index].setAttribute('d', linePath(shown, scale));
      dots[index].setAttribute('d', dotPath(tip(shown), scale));
      leaders[index].setAttribute('d', leaderPath(scale.y(tip(shown).total), center));
      placed(labels[index], 'top', center);
    });
  }, GROW_MS);
  if (oldRoundCount === 0) {
    [...leaders, ...labels].forEach((node) => animate(node, { opacity: [0, 1] }, { duration: GROW_MS }));
  }
}

// Draws the lines from the first round to the last, with the dots at their tips.
function replayGame(series, scale, { lines, dots, leaders }) {
  const roundCount = tip(series[0].curve).round;
  drawFrames(lines[0], (progress) => {
    series.forEach(({ curve }, index) => {
      const until = curveUntil(curve, progress * roundCount);
      lines[index].setAttribute('d', linePath(until, scale));
      dots[index].setAttribute('d', dotPath(tip(until), scale));
    });
  }, REPLAY_MS, REPLAY_DELAY_MS);
  // They only fit once the dots have arrived.
  leaders.forEach((leader) => animate(leader, { opacity: [0, 1] }, { duration: 150, delay: REPLAY_DELAY_MS + REPLAY_MS }));
}

// Draws the game's scores round by round in the container. Needs at least one turn.
// Given the game before the latest turn, the lines grow from there. With replay, the whole game is drawn from the start.
// Past games add a line for the average player in them.
export function renderGraph(container, game, pastGames, { previous, replay = false } = {}) {
  const series = graphSeries(game, pastGames);
  const average = series.find(({ player }) => player === AVERAGE);
  const roundCount = tip(series[0].curve).round;
  const top = topScore(series);
  const scale = graphScale(roundCount, top);
  const { x, y } = scale;

  const scoreTicks = axisTicks(top, 4);
  const lines = series.map(({ player, curve }) => path('graph-line', linePath(curve, scale), player.color));
  if (average) {
    lines[0].classList.add('graph-average');
  }
  const dots = series.map(({ player, curve }) => path('graph-dot', dotPath(tip(curve), scale), player.color));
  const grid = scoreTicks.map((score) => path('graph-grid', `M0 ${y(score)}H100`));

  const labelCenters = labelCentersFor(series, scale);
  const leaders = series.map(({ player, curve }, index) => path(
    'graph-leader',
    leaderPath(y(tip(curve).total), labelCenters[index]),
    player.color,
  ));

  const scoreAxis = element('div', 'graph-score-axis');
  // The hidden widest label gives the column its width; the visible ones are placed on the grid lines.
  const scoreLabels = scoreTicks.map((score) => compactNumber.format(score));
  const widest = scoreLabels.reduce((a, b) => (b.length > a.length ? b : a));
  scoreAxis.append(
    element('span', 'graph-score-sizer', widest),
    ...scoreTicks.map((score, index) => placed(element('span', 'graph-score', scoreLabels[index]), 'top', y(score))),
  );

  const labels = element('div', 'graph-labels');
  labels.append(...series.map(({ player }, index) => {
    const label = element('div', 'graph-label');
    label.append(playerBadge(player), element('span', 'graph-label-name', player.name));
    return placed(label, 'top', labelCenters[index]);
  }));

  const roundAxis = element('div', 'graph-round-axis');
  roundAxis.append(...axisTicks(roundCount, 5).map((round) => placed(element('span', 'graph-round', round), 'left', x(round))));

  const totals = series
    .filter((line) => line !== average)
    .map(({ player, curve }) => `${player.name} ${tip(curve).total}`)
    .join(', ');
  container.setAttribute('aria-label', `${game.finishedAt ? 'Final' : 'Total'} scores in round ${roundCount}: ${totals}${average ? `. Average from earlier games: ${Math.round(tip(average.curve).total)}` : ''}`);
  container.replaceChildren(
    scoreAxis,
    drawing('graph-plot', [...grid, ...lines, ...dots]),
    drawing('graph-leaders', leaders),
    labels,
    roundAxis,
    element('div', 'graph-round-title', 'Round'),
  );
  if (previous && game.turns.length === previous.turns.length + 1) {
    growLatestTurn(graphSeries(previous, pastGames), series, { lines, dots, labels: [...labels.children], leaders });
  }
  if (replay) {
    replayGame(series, scale, { lines, dots, leaders });
  }
}
