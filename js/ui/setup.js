import { MIN_PLAYERS, createGame, loadGame, moveItem, playerCountProblem, saveGame } from '../logic/game.js';
import { loadPlayers } from '../logic/players.js';
import { redrawItems } from './animate.js';
import { SAVE_ERROR, element, playerBadge } from './elements.js';

const unfinished = document.getElementById('setup-unfinished');
const unfinishedPlayers = document.getElementById('setup-unfinished-players');
const tooFew = document.getElementById('setup-too-few');
const form = document.getElementById('setup-form');
const choices = document.getElementById('setup-choices');
const orderSection = document.getElementById('setup-order-section');
const orderList = document.getElementById('setup-order');
const startButton = document.getElementById('setup-start');
const problemText = document.getElementById('setup-problem');
const saveError = document.getElementById('setup-error');

export function startSetup(storage) {
  // The chosen players in turn order.
  let chosen = [];

  function choiceItem(player) {
    const item = document.createElement('li');
    const label = element('label', 'player player-choice');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = chosen.some(({ id }) => id === player.id);
    input.addEventListener('change', () => {
      chosen = chosen.filter(({ id }) => id !== player.id);
      if (input.checked) {
        chosen.push(player);
      }
      redrawItems(form, orderList, renderOrder);
    });
    label.append(input, playerBadge(player), element('span', 'player-name', player.name));
    item.append(label);
    return item;
  }

  function moveButton(player, index, offset) {
    const button = element('button', 'button-secondary move-button', offset < 0 ? '↑' : '↓');
    button.type = 'button';
    button.disabled = !(index + offset in chosen);
    button.setAttribute('aria-label', `Move ${player.name} ${offset < 0 ? 'up' : 'down'}`);
    button.addEventListener('click', () => {
      chosen = moveItem(chosen, index, offset);
      redrawItems(form, orderList, renderOrder);
      // The list was redrawn, so keep focus on the moved player.
      const buttons = [...orderList.children[index + offset].querySelectorAll('button')];
      const same = buttons[offset < 0 ? 0 : 1];
      (same.disabled ? buttons.find((other) => !other.disabled) : same).focus({ preventScroll: true });
    });
    return button;
  }

  function orderItem(player, index) {
    const item = element('li', 'player');
    item.dataset.itemId = player.id;
    const buttons = element('span', 'move-buttons');
    buttons.append(moveButton(player, index, -1), moveButton(player, index, 1));
    item.append(
      element('span', 'player-position', `${index + 1}.`),
      playerBadge(player),
      element('span', 'player-name', player.name),
      buttons,
    );
    return item;
  }

  function renderOrder() {
    orderList.replaceChildren(...chosen.map(orderItem));
    orderSection.hidden = chosen.length === 0;
    const problem = playerCountProblem(chosen.length);
    startButton.disabled = Boolean(problem);
    problemText.textContent = problem;
    saveError.hidden = true;
  }

  function render() {
    const game = loadGame(storage);
    const players = loadPlayers(storage);
    // Leave out chosen players that have been removed since.
    chosen = chosen.filter(({ id }) => players.some((player) => player.id === id));
    unfinished.hidden = !game;
    unfinishedPlayers.textContent = game ? game.players.map(({ name }) => name).join(', ') : '';
    const canChoose = players.length >= MIN_PLAYERS;
    tooFew.hidden = Boolean(game) || canChoose;
    form.hidden = Boolean(game) || !canChoose;
    choices.replaceChildren(...players.map(choiceItem));
    renderOrder();
  }

  function start(event) {
    event.preventDefault();
    // Another tab may have started a game since this view was drawn.
    if (loadGame(storage)) {
      render();
      return;
    }
    const { game, error } = createGame(chosen);
    if (error) {
      return;
    }
    if (!saveGame(storage, game)) {
      saveError.textContent = SAVE_ERROR;
      saveError.hidden = false;
      return;
    }
    location.hash = '#play';
  }

  form.addEventListener('submit', start);
  // Players and the game change in other views, so redraw when this one opens.
  window.addEventListener('hashchange', render);
  render();
}
