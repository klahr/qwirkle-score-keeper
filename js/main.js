import { loadGame } from './logic/game.js';
import { startFullscreen } from './ui/fullscreen.js';
import { startNavigation } from './ui/navigation.js';
import { startPastGames } from './ui/past-games.js';
import { startPlay } from './ui/play.js';
import { startPlayers } from './ui/players.js';
import { startSetup } from './ui/setup.js';

// Browsers that block site data throw on access; the storage module copes with null.
function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const storage = browserStorage();
// Resume an unfinished game, whichever view was open before.
if (loadGame(storage)) {
  history.replaceState(null, '', '#play');
}
startNavigation();
startPlayers(storage);
startSetup(storage);
startPlay(storage);
startFullscreen();
startPastGames(storage);
// Tells the script in index.html that the page works.
document.documentElement.dataset.started = '';
