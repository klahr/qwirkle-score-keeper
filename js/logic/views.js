// Each name matches a data-view section and a navigation link in index.html.
export const VIEWS = ['players', 'setup', 'play', 'past-games'];

export function viewFromHash(hash) {
  const name = hash.replace(/^#/, '');
  return VIEWS.includes(name) ? name : VIEWS[0];
}
