import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame,
  currentPlayer,
  deleteTurn,
  editTurn,
  finalResult,
  finishGame,
  groupRounds,
  lastScorerId,
  loadGame,
  moveItem,
  parseScore,
  playerCountProblem,
  playerForm,
  playerTotal,
  recordTurn,
  saveGame,
  setCurrentPlayer,
} from '../js/logic/game.js';
import { loadPastGames } from '../js/logic/past-games.js';

function fakeStorage() {
  const items = new Map();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  };
}

function somePlayers(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: `id-${i}`,
    name: `Player ${i}`,
    color: '#d62f2f',
    emoji: '🦊',
  }));
}

test('allows 2 to 4 players and explains other counts', () => {
  for (const count of [2, 3, 4]) {
    assert.equal(playerCountProblem(count), '');
  }
  assert.match(playerCountProblem(0), /at least 2/);
  assert.match(playerCountProblem(1), /at least 2/);
  assert.match(playerCountProblem(5), /at most 4.*Uncheck 1 /);
  assert.match(playerCountProblem(6), /at most 4.*Uncheck 2 /);
});

test('moves an item up and down without changing the original', () => {
  const items = ['a', 'b', 'c'];
  assert.deepEqual(moveItem(items, 2, -1), ['a', 'c', 'b']);
  assert.deepEqual(moveItem(items, 0, 1), ['b', 'a', 'c']);
  assert.deepEqual(items, ['a', 'b', 'c']);
});

test('keeps the order when an item would leave the list', () => {
  const items = ['a', 'b'];
  assert.deepEqual(moveItem(items, 0, -1), items);
  assert.deepEqual(moveItem(items, 1, 1), items);
});

test('creates a game with the players in turn order and the first to play', () => {
  const [a, b, c] = somePlayers(3);
  const { game, error } = createGame([c, a, b], new Date('2026-12-30T18:00:00Z'));
  assert.equal(error, undefined);
  assert.deepEqual(game, {
    startedAt: '2026-12-30T18:00:00.000Z',
    players: [c, a, b],
    turns: [],
    currentPlayerId: c.id,
  });
});

test('copies only the id, name, color and emoji of each player', () => {
  const players = somePlayers(2).map((player) => ({ ...player, extra: true }));
  const { game } = createGame(players);
  players[0].name = 'Changed';
  assert.deepEqual(game.players, somePlayers(2));
});

test('refuses to create a game with too few or too many players', () => {
  for (const count of [0, 1, 5]) {
    const result = createGame(somePlayers(count));
    assert.equal(result.game, undefined);
    assert.equal(result.error, playerCountProblem(count));
  }
});

test('loads the saved game', () => {
  const storage = fakeStorage();
  const { game } = createGame(somePlayers(4));
  assert.equal(saveGame(storage, game), true);
  assert.deepEqual(loadGame(storage), game);
});

test('has no game without usable saved data', () => {
  assert.equal(loadGame(fakeStorage()), null);
  assert.equal(loadGame(null), null);
  const storage = fakeStorage();
  for (const value of [null, 'text', [], { players: [] }]) {
    saveGame(storage, value);
    assert.equal(loadGame(storage), null);
  }
});

test('records a turn for the current player and moves to the next', () => {
  const { game } = createGame(somePlayers(3));
  const next = recordTurn(game, 12);
  assert.equal(next.turns.length, 1);
  assert.equal(typeof next.turns[0].id, 'string');
  assert.deepEqual(next.turns, [{ id: next.turns[0].id, playerId: 'id-0', score: 12 }]);
  assert.equal(currentPlayer(next).id, 'id-1');
  assert.deepEqual(game.turns, []);
  assert.equal(currentPlayer(game).id, 'id-0');
});

test('wraps around to the first player and adds up totals from the turns', () => {
  let { game } = createGame(somePlayers(3));
  for (const score of [1, 2, 3, 10]) {
    game = recordTurn(game, score);
  }
  assert.deepEqual(game.turns.map(({ playerId }) => playerId), ['id-0', 'id-1', 'id-2', 'id-0']);
  assert.equal(new Set(game.turns.map(({ id }) => id)).size, 4);
  assert.equal(currentPlayer(game).id, 'id-1');
  assert.deepEqual(game.players.map(({ id }) => playerTotal(game, id)), [11, 2, 3]);
});

test('records a swap or pass as a turn of 0 and moves to the next player', () => {
  const storage = fakeStorage();
  let { game } = createGame(somePlayers(2));
  game = recordTurn(recordTurn(game, 5), 0);
  assert.equal(currentPlayer(game).id, 'id-0');
  game = recordTurn(game, 0);
  assert.equal(currentPlayer(game).id, 'id-1');
  assert.deepEqual(
    game.turns.map(({ playerId, score }) => [playerId, score]),
    [['id-0', 5], ['id-1', 0], ['id-0', 0]],
  );
  assert.deepEqual(game.players.map(({ id }) => playerTotal(game, id)), [5, 0]);
  saveGame(storage, game);
  assert.deepEqual(loadGame(storage), game);
});

test('overrides the current player without recording a turn, and saves it', () => {
  const storage = fakeStorage();
  const game = recordTurn(createGame(somePlayers(4)).game, 5);
  const overridden = setCurrentPlayer(game, 'id-3');
  assert.equal(currentPlayer(overridden).id, 'id-3');
  assert.deepEqual(overridden.turns, game.turns);
  assert.equal(currentPlayer(game).id, 'id-1');
  saveGame(storage, overridden);
  assert.deepEqual(loadGame(storage), overridden);
});

test('continues after the player who scored following an override, wrapping around', () => {
  const { game } = createGame(somePlayers(4));
  for (const [chosen, following] of [['id-2', 'id-3'], ['id-3', 'id-0'], ['id-0', 'id-1']]) {
    const next = recordTurn(setCurrentPlayer(game, chosen), 7);
    assert.deepEqual(next.turns.map(({ playerId }) => playerId), [chosen]);
    assert.equal(currentPlayer(next).id, following);
  }
});

test('an override can go back to a player who already played', () => {
  let game = recordTurn(recordTurn(createGame(somePlayers(3)).game, 1), 2);
  game = recordTurn(setCurrentPlayer(game, 'id-0'), 3);
  assert.equal(currentPlayer(game).id, 'id-1');
  assert.deepEqual(game.players.map(({ id }) => playerTotal(game, id)), [4, 2, 0]);
});

test('ignores an override to someone who is not in the game', () => {
  const { game } = createGame(somePlayers(2));
  assert.deepEqual(setCurrentPlayer(game, 'unknown'), game);
});

test('a player without turns has a total of 0', () => {
  const { game } = createGame(somePlayers(2));
  assert.equal(playerTotal(game, 'id-0'), 0);
});

test('resumes a saved game where it stopped', () => {
  const storage = fakeStorage();
  let { game } = createGame(somePlayers(2));
  game = recordTurn(recordTurn(recordTurn(game, 5), 6), 7);
  saveGame(storage, game);
  const resumed = loadGame(storage);
  assert.equal(currentPlayer(resumed).id, 'id-1');
  assert.equal(playerTotal(resumed, 'id-0'), 12);
  const next = recordTurn(resumed, 8);
  assert.equal(playerTotal(next, 'id-1'), 14);
  assert.equal(currentPlayer(next).id, 'id-0');
});

// Turns of 5, 6, 7 and 8 by players 0, 1, 2 and 0, so player 1 is up.
function gameWithTurns() {
  return [5, 6, 7, 8].reduce(recordTurn, createGame(somePlayers(3)).game);
}

function totals(game) {
  return game.players.map(({ id }) => playerTotal(game, id));
}

test('edits any turn, updating the total but not whose turn it is', () => {
  const game = gameWithTurns();
  const older = editTurn(game, game.turns[0].id, 12);
  assert.deepEqual(older.turns, [{ ...game.turns[0], score: 12 }, ...game.turns.slice(1)]);
  assert.deepEqual(totals(older), [20, 6, 7]);
  assert.equal(currentPlayer(older).id, 'id-1');
  const latest = editTurn(game, game.turns[3].id, 0);
  assert.deepEqual(totals(latest), [5, 6, 7]);
  assert.equal(latest.turns.length, 4);
  assert.equal(currentPlayer(latest).id, 'id-1');
  assert.deepEqual(totals(game), [13, 6, 7]);
});

test('deleting the latest turn makes it that player’s turn again', () => {
  let game = gameWithTurns();
  game = deleteTurn(game, game.turns[3].id);
  assert.deepEqual(totals(game), [5, 6, 7]);
  assert.equal(currentPlayer(game).id, 'id-0');
  game = deleteTurn(game, game.turns[2].id);
  assert.deepEqual(totals(game), [5, 6, 0]);
  assert.equal(currentPlayer(game).id, 'id-2');
});

test('deleting the latest turn undoes it even after an override', () => {
  const game = setCurrentPlayer(gameWithTurns(), 'id-2');
  assert.equal(currentPlayer(deleteTurn(game, game.turns[3].id)).id, 'id-0');
});

test('deleting an older turn leaves the current player as it is', () => {
  const game = gameWithTurns();
  const next = deleteTurn(game, game.turns[1].id);
  assert.deepEqual(next.turns, [game.turns[0], game.turns[2], game.turns[3]]);
  assert.deepEqual(totals(next), [13, 0, 7]);
  assert.equal(currentPlayer(next).id, 'id-1');
});

test('deleting the only turn returns to the start of the game', () => {
  const { game } = createGame(somePlayers(2));
  const played = recordTurn(game, 9);
  assert.deepEqual(deleteTurn(played, played.turns[0].id), game);
});

test('ignores editing or deleting an unknown turn', () => {
  const game = gameWithTurns();
  assert.deepEqual(editTurn(game, 'unknown', 1), game);
  assert.deepEqual(deleteTurn(game, 'unknown'), game);
});

test('accepts 0 for an edited turn and rejects anything but whole numbers', () => {
  assert.deepEqual(parseScore('0', 0), { score: 0 });
  assert.deepEqual(parseScore(' 24 ', 0), { score: 24 });
  for (const text of ['', ' ', '-1', '1.5', '1e2', 'abc']) {
    const result = parseScore(text, 0);
    assert.equal(result.score, undefined, text);
    assert.match(result.error, /whole number, 0 or higher/);
  }
});

test('accepts whole number scores from 1 up', () => {
  for (const [text, score] of [['1', 1], ['16', 16], [' 24 ', 24], ['100', 100]]) {
    assert.deepEqual(parseScore(text), { score });
  }
});

test('rejects any other score with a message', () => {
  for (const text of ['', ' ', '0', '-3', '+3', '1.5', '1,5', '1e2', '0x10', '1 2', 'abc', '9'.repeat(20)]) {
    const result = parseScore(text);
    assert.equal(result.score, undefined, text);
    assert.match(result.error, /whole number, 1 or higher/);
  }
});

// Records these scores in turn order.
function gameWithScores(count, scores) {
  return scores.reduce(recordTurn, createGame(somePlayers(count), new Date('2026-12-30T18:00:00Z')).game);
}

test('finds the last player with a score above 0', () => {
  assert.equal(lastScorerId(gameWithScores(3, [5, 8, 0, 0])), 'id-1');
  assert.equal(lastScorerId(gameWithScores(3, [5, 8, 0, 2])), 'id-0');
});

test('finds no last scorer when nobody has scored', () => {
  assert.equal(lastScorerId(gameWithScores(2, [])), null);
  assert.equal(lastScorerId(gameWithScores(2, [0, 0])), null);
});

test('gives 6 bonus points to the player who went out, which can decide the winner', () => {
  const [a, b] = somePlayers(2);
  assert.deepEqual(finalResult(gameWithScores(2, [10, 5]), 'id-1', new Date('2026-12-30T19:00:00Z')), {
    startedAt: '2026-12-30T18:00:00.000Z',
    finishedAt: '2026-12-30T19:00:00.000Z',
    players: [{ ...a, score: 10 }, { ...b, score: 11 }],
    turns: [{ playerId: 'id-0', score: 10 }, { playerId: 'id-1', score: 5 }],
    wentOutId: 'id-1',
    winnerIds: ['id-1'],
  });
});

test('players tied for the highest score share the win', () => {
  assert.deepEqual(finalResult(gameWithScores(3, [10, 4, 3]), 'id-1').winnerIds, ['id-0', 'id-1']);
});

test('finishing moves the game to past games, after the earlier ones', () => {
  const storage = fakeStorage();
  const first = gameWithScores(2, [3]);
  const second = { ...gameWithScores(2, [4]), startedAt: '2026-12-30T20:00:00.000Z' };
  const at = new Date('2026-12-30T21:00:00Z');
  for (const game of [first, second]) {
    saveGame(storage, game);
    assert.equal(finishGame(storage, 'id-0', at), true);
    assert.equal(loadGame(storage), null);
  }
  assert.deepEqual(loadPastGames(storage), [finalResult(first, 'id-0', at), finalResult(second, 'id-0', at)]);
  assert.equal(storage.items.size, 1);
});

test('finishing twice saves the game once', () => {
  const storage = fakeStorage();
  saveGame(storage, gameWithScores(2, [3]));
  finishGame(storage, 'id-0');
  assert.equal(finishGame(storage, 'id-1'), true);
  assert.deepEqual(loadPastGames(storage).map(({ wentOutId }) => wentOutId), ['id-0']);
});

test('a game that was saved but not cleared counts as finished', () => {
  const storage = fakeStorage();
  storage.removeItem = () => {
    throw new Error('interrupted');
  };
  saveGame(storage, gameWithScores(2, [3]));
  assert.equal(finishGame(storage, 'id-0'), true);
  assert.equal(loadGame(storage), null);
  finishGame(storage, 'id-0');
  assert.equal(loadPastGames(storage).length, 1);
  const next = { ...gameWithScores(2, []), startedAt: '2026-12-30T20:00:00.000Z' };
  saveGame(storage, next);
  assert.deepEqual(loadGame(storage), next);
});

test('keeps the unfinished game when it cannot be saved to past games', () => {
  const storage = fakeStorage();
  const game = gameWithScores(2, [3]);
  saveGame(storage, game);
  storage.setItem = () => {
    throw new Error('full');
  };
  assert.equal(finishGame(storage, 'id-0'), false);
  assert.deepEqual(loadGame(storage), game);
});

function roundPlayers(game) {
  return groupRounds(game.turns).map((round) => round.map(({ playerId }) => playerId));
}

test('groups the turns in rounds, with the latest one possibly incomplete', () => {
  const { game } = createGame(somePlayers(3));
  assert.deepEqual(groupRounds(game.turns), []);
  const played = [5, 0, 3, 4].reduce(recordTurn, game);
  assert.deepEqual(groupRounds(played.turns), [played.turns.slice(0, 3), played.turns.slice(3)]);
});

test('a round holds each player once when the turn order is overridden', () => {
  const { game } = createGame(somePlayers(3));
  const otherStart = [1, 2, 3, 4].reduce(recordTurn, setCurrentPlayer(game, 'id-2'));
  assert.deepEqual(roundPlayers(otherStart), [['id-2', 'id-0', 'id-1'], ['id-2']]);
  const skipped = [2, 3].reduce(recordTurn, setCurrentPlayer(recordTurn(game, 1), 'id-2'));
  assert.deepEqual(roundPlayers(skipped), [['id-0', 'id-2'], ['id-0']]);
  const again = recordTurn(setCurrentPlayer(recordTurn(game, 1), 'id-0'), 2);
  assert.deepEqual(roundPlayers(again), [['id-0'], ['id-0']]);
});

function forms(...scores) {
  const game = scores.reduce(recordTurn, createGame(somePlayers(2)).game);
  return game.players.map(({ id }) => playerForm(game, id));
}

test('a player has no form before their third turn', () => {
  assert.deepEqual(forms(), [null, null]);
  assert.deepEqual(forms(12, 1, 12, 1), [null, null]);
  assert.deepEqual(forms(12, 1, 12, 1, 12), ['high', null]);
});

test('form is high or low only when clearly away from the average turn', () => {
  assert.deepEqual(forms(12, 2, 12, 2, 12, 2), ['high', 'low']);
  assert.deepEqual(forms(6, 5, 6, 5, 6, 5), [null, null]);
  // Exactly 25% above and below the average of 4.
  assert.deepEqual(forms(5, 3, 5, 3, 5, 3), [null, null]);
  assert.deepEqual(forms(0, 0, 0, 0, 0, 0), [null, null]);
});

test('form follows the latest three turns, with swaps as 0', () => {
  assert.deepEqual(forms(12, 4, 12, 4, 12, 4, 0, 4, 0, 4, 0, 4), ['low', null]);
});
