import { load, save } from './storage.js';

const KEY = 'players';

export const COLORS = [
  { name: 'Red', value: '#d62f2f' },
  { name: 'Blue', value: '#2563c9' },
  { name: 'Green', value: '#2e8b3d' },
  { name: 'Orange', value: '#ee7d11' },
  { name: 'Purple', value: '#7e3fb5' },
  { name: 'Yellow', value: '#e3b505' },
  { name: 'Pink', value: '#e0559b' },
  { name: 'Teal', value: '#12908e' },
  { name: 'Brown', value: '#84532f' },
  { name: 'Sky blue', value: '#4fb0e8' },
  { name: 'Lime', value: '#8fbf26' },
  { name: 'Gray', value: '#6b7280' },
];

export const EMOJIS = [
  { name: 'Fox', value: '🦊' },
  { name: 'Frog', value: '🐸' },
  { name: 'Panda', value: '🐼' },
  { name: 'Lion', value: '🦁' },
  { name: 'Octopus', value: '🐙' },
  { name: 'Unicorn', value: '🦄' },
  { name: 'Penguin', value: '🐧' },
  { name: 'Koala', value: '🐨' },
  { name: 'Tiger', value: '🐯' },
  { name: 'Bee', value: '🐝' },
  { name: 'Turtle', value: '🐢' },
  { name: 'Owl', value: '🦉' },
  { name: 'Rocket', value: '🚀' },
  { name: 'Star', value: '⭐' },
  { name: 'Rainbow', value: '🌈' },
  { name: 'Pizza', value: '🍕' },
  { name: 'Robot', value: '🤖' },
  { name: 'Ghost', value: '👻' },
];

export function loadPlayers(storage) {
  const players = load(storage, KEY, []);
  return Array.isArray(players) ? players : [];
}

export function savePlayers(storage, players) {
  return save(storage, KEY, players);
}

// Returns { players } with the new player last, or { error } to show the user.
export function addPlayer(players, { name, color, emoji }) {
  const trimmed = name.trim();
  if (!trimmed) {
    return { error: 'Enter a name for the player.' };
  }
  return { players: [...players, { id: createId(), name: trimmed, color, emoji }] };
}

export function removePlayer(players, id) {
  return players.filter((player) => player.id !== id);
}

export function defaultLook(players) {
  return {
    color: leastUsed(COLORS, players.map((player) => player.color)),
    emoji: leastUsed(EMOJIS, players.map((player) => player.emoji)),
  };
}

// The first unused value, or the first of the least used once all are taken.
function leastUsed(palette, used) {
  const counts = palette.map(({ value }) => used.filter((item) => item === value).length);
  return palette[counts.indexOf(Math.min(...counts))].value;
}

// crypto.randomUUID is missing when a phone opens the page over plain http.
function createId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
