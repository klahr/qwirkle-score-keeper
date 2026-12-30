import { axisTicks, scoreSeries, spreadLabels } from '../logic/graph.js';
import { element, playerBadge } from './elements.js';

const SVG = 'http://www.w3.org/2000/svg';
// Room for each player's label, in percent of the graph's height. Matches .graph-label in the CSS.
const LABEL_GAP = 13;
// Keeps the axis useful while the scores are still low.
const MIN_TOP_SCORE = 10;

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

// Draws the game's scores turn by turn in the container. Needs at least one turn.
export function renderGraph(container, game) {
  const series = scoreSeries(game);
  const turnCount = game.turns.length;
  const top = Math.max(MIN_TOP_SCORE, ...series.map(({ values }) => values.at(-1)));
  const x = (turn) => (turn / turnCount) * 100;
  const y = (score) => 100 - (score / top) * 100;

  const scoreTicks = axisTicks(top, 4);
  const lines = series.map(({ player, values }) => path(
    'graph-line',
    `M${values.map((score, turn) => `${x(turn)} ${y(score)}`).join('L')}`,
    player.color,
  ));
  // A line without length, whose round ends make a dot that isn't stretched.
  const dots = series.map(({ player, values }) => path('graph-dot', `M100 ${y(values.at(-1))}h0`, player.color));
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

  const totals = series.map(({ player, values }) => `${player.name} ${values.at(-1)}`).join(', ');
  container.setAttribute('aria-label', `Total scores after ${turnCount} ${turnCount === 1 ? 'turn' : 'turns'}: ${totals}`);
  container.replaceChildren(
    scoreAxis,
    drawing('graph-plot', [...grid, ...lines, ...dots]),
    drawing('graph-leaders', leaders),
    labels,
    turnAxis,
    element('div', 'graph-turn-title', 'Turns played'),
  );
}
