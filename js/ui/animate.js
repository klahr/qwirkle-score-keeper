// Animations only decorate what is already drawn and saved, so nothing waits for them.

import { COLORS } from '../logic/players.js';

const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.3, 1)';
const FLY_MS = 350;
const COUNT_MS = 300;
const MOVE_MS = 220;
const CONFETTI_PIECES = 36;
const BURST_PIECES = 18;
const TILE_SHAPES = ['●', '■', '◆', '★', '✚'];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export function motionAllowed() {
  return !reducedMotion.matches;
}

export function animate(node, keyframes, options) {
  return node.animate(keyframes, { easing: EASE_OUT, fill: 'backwards', ...options });
}

export function pop(node, scale = 1.08, delay = 0) {
  animate(node, { transform: ['none', `scale(${scale})`, 'none'] }, { duration: 250, delay });
}

// Turns the node around once, like a tile that is swapped.
export function flip(node) {
  animate(node, { transform: ['perspective(20rem) rotateY(0)', 'perspective(20rem) rotateY(360deg)'] }, { duration: 500 });
}

// Sends a ring of the color out from the node's edge.
export function ring(node, color, delay = 0) {
  animate(node, { boxShadow: [`0 0 0 0 ${color}`, '0 0 0 0.75rem transparent'] }, { duration: 500, delay });
}

// Shakes an input that has an error.
export function shake(node) {
  if (motionAllowed()) {
    const transform = ['none', 'translateX(-6px)', 'translateX(6px)', 'translateX(-4px)', 'translateX(4px)', 'none'];
    animate(node, { transform }, { duration: 300, easing: 'linear' });
  }
}

// Grows the node from nothing to a little too large and back.
export function appear(node) {
  animate(node, { transform: ['scale(0)', 'scale(1.3)', 'none'] }, { duration: 450 });
}

export function enter(node, from, delay = 0) {
  animate(node, { opacity: [0, 1], transform: [from, 'none'] }, { duration: MOVE_MS, delay });
}

// Counts the number in the node from one value to another. Stops when a redraw replaces the node.
export function countTo(node, from, to, delay = 0, duration = COUNT_MS) {
  const start = performance.now() + delay;
  node.textContent = from;
  // Reads the clock itself: a frame's own timestamp can lag behind it.
  function step() {
    if (!node.isConnected) {
      return;
    }
    const progress = Math.min(1, Math.max(0, (performance.now() - start) / duration));
    node.textContent = progress === 1 ? to : Math.round(from + (to - from) * progress);
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }
  requestAnimationFrame(step);
}

// Shows a decoration in the container while it animates. The CSS keeps it from taking taps.
function showWhile(container, node, keyframes, options) {
  node.classList.add('animation-extra');
  node.setAttribute('aria-hidden', 'true');
  container.append(node);
  animate(node, keyframes, options).onfinish = () => node.remove();
}

// Sends a copy of the points from the tapped control to the total. Returns when it lands, in ms.
export function flyScore(container, points, source, target) {
  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const chip = document.createElement('span');
  chip.className = 'flying-score';
  chip.textContent = `+${points}`;
  chip.style.left = `${from.left + from.width / 2}px`;
  chip.style.top = `${from.top + from.height / 2}px`;
  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top + to.height / 2 - (from.top + from.height / 2);
  showWhile(container, chip, [
    { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' },
    { opacity: 1, transform: `translate(calc(-50% + ${x * 0.8}px), calc(-50% + ${y * 0.8}px)) scale(1.1)`, offset: 0.7 },
    { opacity: 0, transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(0.6)` },
  ], { duration: FLY_MS, easing: 'ease-in-out' });
  return FLY_MS * 0.7;
}

// Remembers where the list's items are, before they are redrawn. Items can be nested and are matched by data-item-id.
export function itemPositions(list) {
  const listTop = list.getBoundingClientRect().top;
  return new Map([...list.querySelectorAll('[data-item-id]')].map((item) => {
    const { top, left, width } = item.getBoundingClientRect();
    return [item.dataset.itemId, { item, top, left, width, offset: top - listTop }];
  }));
}

// Moves the redrawn items from their old places, and lets new ones enter and removed ones leave.
export function animateItems(container, list, before) {
  const listTop = list.getBoundingClientRect().top;
  const removed = new Map(before);
  const items = [...list.querySelectorAll('[data-item-id]')].map((item) => ({ item, rect: item.getBoundingClientRect() }));
  for (const { item, rect } of items) {
    const old = before.get(item.dataset.itemId);
    removed.delete(item.dataset.itemId);
    if (rect.top > window.innerHeight || rect.bottom < 0) {
      continue;
    }
    if (!old) {
      enter(item, 'translateY(-50%)');
      continue;
    }
    const distance = old.offset - (rect.top - listTop);
    if (Math.abs(distance) > 0.5) {
      animate(item, { transform: [`translateY(${distance}px)`, 'none'] }, { duration: MOVE_MS });
    }
  }
  for (const { item, top, left, width, offset } of removed.values()) {
    item.inert = true;
    item.style.left = `${left}px`;
    item.style.width = `${width}px`;
    // An emptied list is hidden and has no place of its own.
    item.style.top = `${list.hidden ? top : listTop + offset}px`;
    showWhile(container, item, { opacity: [1, 0], transform: ['none', 'translateX(-25%)'] }, { duration: MOVE_MS });
  }
}

// Redraws the list and animates what that changed.
export function redrawItems(container, list, redraw) {
  if (!motionAllowed()) {
    redraw();
    return;
  }
  const before = itemPositions(list);
  redraw();
  animateItems(container, list, before);
}

// Throws colored tile shapes out from the middle of the target.
export function burst(container, target, delay = 0) {
  const { left, top, width, height } = target.getBoundingClientRect();
  for (let index = 0; index < BURST_PIECES; index += 1) {
    const piece = document.createElement('span');
    piece.className = 'burst';
    piece.textContent = TILE_SHAPES[index % TILE_SHAPES.length];
    piece.style.color = COLORS[index % COLORS.length].value;
    piece.style.left = `${left + width / 2}px`;
    piece.style.top = `${top + height / 2}px`;
    const angle = ((index + Math.random()) / BURST_PIECES) * 2 * Math.PI;
    const distance = 4 + Math.random() * 4;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    const turn = Math.random() * 360 - 180;
    showWhile(container, piece, [
      { opacity: 0, transform: 'translate(-50%, -50%) scale(0.3)' },
      { opacity: 1, offset: 0.1 },
      { opacity: 1, offset: 0.6 },
      { opacity: 0, transform: `translate(calc(-50% + ${x}rem), calc(-50% + ${y}rem)) rotate(${turn}deg)` },
    ], { duration: 800, delay });
  }
}

// Drops the winners' colors and emoji over the page.
export function confetti(container, winners) {
  for (let index = 0; index < CONFETTI_PIECES; index += 1) {
    const { color, emoji } = winners[index % winners.length];
    const piece = document.createElement('span');
    piece.className = 'confetti';
    if (Math.floor(index / winners.length) % 3 === 0) {
      piece.textContent = emoji;
    } else {
      piece.style.backgroundColor = color;
    }
    piece.style.left = `${Math.random() * 95}%`;
    const drift = Math.random() * 6 - 3;
    const turn = Math.random() * 720 - 360;
    showWhile(container, piece, [
      { opacity: 1, transform: 'none' },
      { opacity: 1, offset: 0.7 },
      { opacity: 0, transform: `translate(${drift}rem, 90vh) rotate(${turn}deg)` },
    ], { duration: 1100 + Math.random() * 700, delay: Math.random() * 400, easing: 'cubic-bezier(0.3, 0.2, 0.7, 0.9)' });
  }
}
