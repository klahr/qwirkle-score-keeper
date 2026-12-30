import { viewFromHash } from '../logic/views.js';
import { enter, motionAllowed, pop } from './animate.js';

// Slides the view in from the side its link is on, compared with the view that was open.
function animateView(from, to) {
  const views = [...document.querySelectorAll('[data-view]')];
  // No further than the page's side padding, so the page never gets wider than the screen.
  enter(to, views.indexOf(to) > views.indexOf(from) ? 'translateX(1rem)' : 'translateX(-1rem)');
  pop(document.querySelector('.app-nav a[aria-current="page"] .nav-icon'), 1.15);
}

function showView(name, animated) {
  const from = document.querySelector('[data-view]:not([hidden])');
  const to = document.querySelector(`[data-view="${name}"]`);
  for (const section of document.querySelectorAll('[data-view]')) {
    section.hidden = section.dataset.view !== name;
  }
  // The play view needs the height for the scores.
  document.querySelector('.app-header').hidden = name === 'play';
  for (const link of document.querySelectorAll('.app-nav a')) {
    if (link.hash === `#${name}`) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }
  window.scrollTo(0, 0);
  if (animated && from !== to && motionAllowed()) {
    animateView(from, to);
  }
}

// The view lives in the URL hash, so reload and the back button work.
export function startNavigation() {
  const update = (animated) => showView(viewFromHash(location.hash), animated);
  window.addEventListener('hashchange', () => update(true));
  update(false);
}
