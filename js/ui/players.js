import {
  COLORS,
  EMOJIS,
  addPlayer,
  defaultLook,
  loadPlayers,
  removePlayer,
  savePlayers,
} from '../logic/players.js';

const SAVE_ERROR = "The change couldn't be saved. Check that the browser allows this page to store data.";

const heading = document.getElementById('players-heading');
const list = document.getElementById('player-list');
const empty = document.getElementById('players-empty');
const form = document.getElementById('player-form');
const nameInput = form.elements.name;
const nameError = document.getElementById('player-name-error');
const status = document.getElementById('player-status');

function element(tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function paletteOption(group, { name, value }) {
  const label = element('label', 'palette-option');
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = group;
  input.value = value;
  input.setAttribute('aria-label', name);
  const swatch = element('span', 'palette-swatch', group === 'emoji' ? value : '');
  if (group === 'color') {
    swatch.style.backgroundColor = value;
  }
  label.append(input, swatch);
  return label;
}

function playerItem(player, onRemove) {
  const item = element('li', 'player');
  const badge = element('span', 'player-badge', player.emoji);
  badge.style.backgroundColor = player.color;
  badge.setAttribute('aria-hidden', 'true');
  const button = element('button', 'button-secondary', 'Remove');
  button.type = 'button';
  button.setAttribute('aria-label', `Remove ${player.name}`);
  button.addEventListener('click', () => onRemove(player));
  item.append(badge, element('span', 'player-name', player.name), button);
  return item;
}

function showNameError(message) {
  nameError.textContent = message;
  nameError.hidden = !message;
  nameInput.setAttribute('aria-invalid', String(Boolean(message)));
}

export function startPlayers(storage) {
  function renderList() {
    const players = loadPlayers(storage);
    list.replaceChildren(...players.map((player) => playerItem(player, remove)));
    list.hidden = players.length === 0;
    empty.hidden = players.length > 0;
  }

  function resetForm() {
    const look = defaultLook(loadPlayers(storage));
    nameInput.value = '';
    form.elements.color.value = look.color;
    form.elements.emoji.value = look.emoji;
  }

  function remove(player) {
    if (!confirm(`Remove ${player.name} from the saved players?`)) {
      return;
    }
    const saved = savePlayers(storage, removePlayer(loadPlayers(storage), player.id));
    status.textContent = saved ? `${player.name} was removed.` : SAVE_ERROR;
    renderList();
    // The tapped button is gone, so give keyboard and screen reader users a place to continue.
    heading.focus({ preventScroll: true });
  }

  function add(event) {
    event.preventDefault();
    status.textContent = '';
    const { players, error } = addPlayer(loadPlayers(storage), {
      name: nameInput.value,
      color: form.elements.color.value,
      emoji: form.elements.emoji.value,
    });
    showNameError(error ?? '');
    if (error) {
      nameInput.focus();
      return;
    }
    if (!savePlayers(storage, players)) {
      status.textContent = SAVE_ERROR;
      return;
    }
    status.textContent = `${players.at(-1).name} was added.`;
    renderList();
    resetForm();
  }

  document.getElementById('color-palette').append(...COLORS.map((color) => paletteOption('color', color)));
  document.getElementById('emoji-palette').append(...EMOJIS.map((emoji) => paletteOption('emoji', emoji)));
  form.addEventListener('submit', add);
  nameInput.addEventListener('input', () => showNameError(''));
  renderList();
  resetForm();
}
