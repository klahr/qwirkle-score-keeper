export const SAVE_ERROR = "The change couldn't be saved. Check that the browser allows this page to store data.";

export function element(tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

export function playerBadge(player) {
  const badge = element('span', 'player-badge', player.emoji);
  badge.style.backgroundColor = player.color;
  badge.setAttribute('aria-hidden', 'true');
  return badge;
}
