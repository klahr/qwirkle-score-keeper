import { averageValues, axisTicks, scoreSeries, spreadLabels, valuesUntil } from '../logic/graph.js';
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
const GROW_STEPS = 10;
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

// The lines in a group that can be scaled, cut off where the graph ends on the right.
function lineGroup(lines, clipId) {
  const clip = document.createElementNS(SVG, 'clipPath');
  clip.id = clipId;
  const area = document.createElementNS(SVG, 'rect');
  Object.entries({ x: -5, y: -5, width: 105, height: 110 }).forEach(([name, value]) => area.setAttribute(name, value));
  clip.append(area);
  const clipped = document.createElementNS(SVG, 'g');
  clipped.setAttribute('clip-path', `url(#${clipId})`);
  const group = document.createElementNS(SVG, 'g');
  group.append(...lines);
  clipped.append(group);
  return { group, nodes: [clip, clipped] };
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

function topScore(series, turn) {
  return Math.max(MIN_TOP_SCORE, ...series.map(({ values }) => values[turn]));
}

// Makes room for the latest turn by squeezing the lines from their old scale, while the ends follow.
function growLatestTurn(series, { group, dots, labels, leaders }) {
  const turnCount = series[0].values.length - 1;
  const options = { duration: GROW_MS };
  if (turnCount === 1) {
    animate(group, { transform: ['scaleX(0)', 'scaleX(1)'] }, options);
    [...dots, ...leaders, ...labels].forEach((node) => animate(node, { opacity: [0, 1] }, options));
    return;
  }
  const top = topScore(series, turnCount);
  const oldTop = topScore(series, turnCount - 1);
  const scaleAt = (progress) => ({
    x: 1 + (1 - progress) / (turnCount - 1),
    y: 1 + (top / oldTop - 1) * (1 - progress),
  });
  // Scales from the bottom left corner, where the lines start.
  const scaled = ({ x, y }) => `translateY(100px) scale(${x}, ${y}) translateY(-100px)`;
  animate(group, { transform: [scaled(scaleAt(0)), scaled(scaleAt(1))] }, options);
  series.forEach(({ values }, index) => {
    // Follows the point where the scaled line leaves the graph.
    const transform = Array.from({ length: GROW_STEPS + 1 }, (_, step) => {
      const scale = scaleAt(step / GROW_STEPS);
      const added = Math.max(0, turnCount / scale.x - (turnCount - 1));
      const score = values.at(-2) + (values.at(-1) - values.at(-2)) * added;
      return `translateY(${((values.at(-1) - score * scale.y) / top) * 100}px)`;
    });
    animate(dots[index], { transform }, options);
  });
  const oldEnds = series.map(({ values }) => 100 - (values.at(-2) / oldTop) * 100);
  const oldCenters = spreadLabels(oldEnds, LABEL_GAP);
  const height = labels[0].parentElement.clientHeight;
  labels.forEach((label, index) => {
    const distance = ((oldCenters[index] - parseFloat(label.style.top)) / 100) * height;
    animate(label, { transform: [`translateY(calc(-50% + ${distance}px))`, 'translateY(-50%)'] }, options);
  });
  // They only fit once the ends and labels have arrived.
  leaders.forEach((leader) => animate(leader, { opacity: [0, 1] }, { duration: 150, delay: GROW_MS * 0.8 }));
}

// Draws the lines from the first turn to the last, with the dots at their tips.
// Stops when a redraw replaces the lines.
function replayGame(series, { lines, dots, leaders, linePath, dotPath }) {
  const turnCount = series[0].values.length - 1;
  const start = performance.now() + REPLAY_DELAY_MS;
  function step() {
    const progress = Math.min(1, Math.max(0, (performance.now() - start) / REPLAY_MS));
    const turn = progress * turnCount;
    series.forEach(({ values }, index) => {
      const until = valuesUntil(values, turn);
      lines[index].setAttribute('d', linePath(until, turn));
      dots[index].setAttribute('d', dotPath(until.at(-1), turn));
    });
    if (progress < 1 && lines[0].isConnected) {
      requestAnimationFrame(step);
    }
  }
  step();
  // They only fit once the dots have arrived.
  leaders.forEach((leader) => animate(leader, { opacity: [0, 1] }, { duration: 150, delay: REPLAY_DELAY_MS + REPLAY_MS }));
}

// Draws the game's scores turn by turn in the container. Needs at least one turn.
// Given the game before the latest turn, the lines grow from there. With replay, the whole game is drawn from the start.
// Past games add a line for the average player in them.
export function renderGraph(container, game, pastGames, { previous, replay = false } = {}) {
  const playerSeries = scoreSeries(game);
  const average = averageValues(game, pastGames);
  // The average comes first, so the players' lines are drawn on top of it.
  const series = average ? [{ player: AVERAGE, values: average }, ...playerSeries] : playerSeries;
  const turnCount = game.turns.length;
  const top = topScore(series, turnCount);
  const x = (turn) => (turn / turnCount) * 100;
  const y = (score) => 100 - (score / top) * 100;

  const scoreTicks = axisTicks(top, 4);
  // The last value is at lastTurn, which can be partway through a turn.
  const linePath = (values, lastTurn) => (
    `M${values.map((score, turn) => `${x(Math.min(turn, lastTurn))} ${y(score)}`).join('L')}`
  );
  const lines = series.map(({ player, values }) => path('graph-line', linePath(values, turnCount), player.color));
  if (average) {
    lines[0].classList.add('graph-average');
  }
  // A line without length, whose round ends make a dot that isn't stretched.
  const dotPath = (score, turn) => `M${x(turn)} ${y(score)}h0`;
  const dots = series.map(({ player, values }) => path('graph-dot', dotPath(values.at(-1), turnCount), player.color));
  // The play view and the final result each have a graph in the page, so their ids must differ.
  const { group, nodes } = lineGroup(lines, `${container.id}-clip`);
  const grid = scoreTicks.map((score) => path('graph-grid', `M0 ${y(score)}H100`));

  const ends = series.map(({ values }) => y(values.at(-1)));
  const labelCenters = spreadLabels(ends, LABEL_GAP);
  const leaders = series.map(({ player }, index) => path(
    'graph-leader',
    `M0 ${ends[index]}L100 ${labelCenters[index]}`,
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

  const turnAxis = element('div', 'graph-turn-axis');
  turnAxis.append(...axisTicks(turnCount, 5).map((turn) => placed(element('span', 'graph-turn', turn), 'left', x(turn))));

  const totals = playerSeries.map(({ player, values }) => `${player.name} ${values.at(-1)}`).join(', ');
  container.setAttribute('aria-label', `${game.finishedAt ? 'Final' : 'Total'} scores after ${turnCount} ${turnCount === 1 ? 'turn' : 'turns'}: ${totals}${average ? `. Average from earlier games: ${Math.round(average.at(-1))}` : ''}`);
  container.replaceChildren(
    scoreAxis,
    drawing('graph-plot', [...grid, ...nodes, ...dots]),
    drawing('graph-leaders', leaders),
    labels,
    turnAxis,
    element('div', 'graph-turn-title', 'Turns played'),
  );
  if (previous && turnCount === previous.turns.length + 1) {
    growLatestTurn(series, { group, dots, labels: [...labels.children], leaders });
  }
  if (replay) {
    replayGame(series, { lines, dots, leaders, linePath, dotPath });
  }
}
