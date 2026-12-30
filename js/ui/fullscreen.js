const button = document.getElementById('play-fullscreen');

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // The browser refused; the page works the same without full screen.
  }
}

export function startFullscreen() {
  // An older index.html from the browser's cache has no button; the rest of the page must still start.
  if (!button) {
    return;
  }
  // Some phone browsers, such as Safari on iPhone, may not let a page go full screen.
  button.hidden = !document.fullscreenEnabled;
  button.addEventListener('click', toggleFullscreen);
  // Full screen can also end without the button, with Esc or the phone's back gesture.
  document.addEventListener('fullscreenchange', () => {
    button.setAttribute('aria-pressed', String(document.fullscreenElement !== null));
  });
}
