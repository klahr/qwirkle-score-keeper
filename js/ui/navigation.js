import { viewFromHash } from '../logic/views.js';

function showView(name) {
  for (const section of document.querySelectorAll('[data-view]')) {
    section.hidden = section.dataset.view !== name;
  }
  for (const link of document.querySelectorAll('.app-nav a')) {
    if (link.hash === `#${name}`) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }
  window.scrollTo(0, 0);
}

// The view lives in the URL hash, so reload and the back button work.
export function startNavigation() {
  const update = () => showView(viewFromHash(location.hash));
  window.addEventListener('hashchange', update);
  update();
}
