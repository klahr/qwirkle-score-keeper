import { startNavigation } from './ui/navigation.js';
import { startPlayers } from './ui/players.js';

// Browsers that block site data throw on access; the storage module copes with null.
function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

startNavigation();
startPlayers(browserStorage());
