import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const SCRIPT = HTML.match(/<script>([\s\S]*?)<\/script>/)[1];
const KEY = 'qwirkle-score-keeper:refreshes';
const FOLDER = 'https://example.com/app/';

// Runs the inline script of index.html against a stand-in for the browser.
function openPage({ tries = 0, resources = [], offline = false, onWait = () => {} } = {}) {
  const listeners = {};
  const listen = (type, listener) => { listeners[type] = listener; };
  const elements = { 'start-error': { hidden: true }, 'start-error-details': { hidden: true, textContent: '' } };
  const session = new Map(tries ? [[KEY, String(tries)]] : []);
  const page = { waits: [], fetched: [], reloads: 0, session, dataset: {} };
  const context = {
    URL,
    location: { href: `${FOLDER}#play`, reload: () => { page.reloads += 1; } },
    document: {
      documentElement: { dataset: page.dataset },
      getElementById: (id) => elements[id],
      addEventListener: listen,
    },
    sessionStorage: {
      getItem: (key) => session.get(key) ?? null,
      setItem: (key, value) => session.set(key, String(value)),
      removeItem: (key) => session.delete(key),
    },
    performance: { getEntriesByType: () => resources },
    fetch: async (url) => {
      if (offline) {
        throw new TypeError('offline');
      }
      page.fetched.push(url);
    },
    setTimeout: (callback, delay) => {
      page.waits.push(delay);
      onWait(page);
      callback();
    },
  };
  context.window = { addEventListener: listen };
  vm.runInNewContext(SCRIPT, context);
  page.error = (event) => listeners.error({ target: {}, ...event });
  page.start = () => { page.dataset.started = ''; };
  page.parsed = async () => {
    listeners.DOMContentLoaded();
    await new Promise((resolve) => setImmediate(resolve));
  };
  page.message = () => (elements['start-error'].hidden ? null : elements['start-error-details'].textContent);
  return page;
}

const UNRELATED = { message: 'Error: x', filename: `${FOLDER}#play`, lineno: 7 };

test('an unrelated error does nothing when the page starts', async () => {
  for (const tries of [0, 3]) {
    const page = openPage({ tries });
    page.error(UNRELATED);
    page.start();
    await page.parsed();
    assert.equal(page.reloads, 0);
    assert.equal(page.message(), null);
    assert.equal(page.session.size, 0);
  }
});

test('a page that does not start fetches its own files again and reloads', async () => {
  const resources = [{ name: `${FOLDER}js/main.js` }, { name: 'https://other.example/x.js' }];
  for (const [tries, delay] of [[0, 0], [1, 2000], [2, 5000]]) {
    const page = openPage({ tries, resources });
    await page.parsed();
    assert.deepEqual(page.waits, [delay]);
    assert.deepEqual(page.fetched, [FOLDER, `${FOLDER}js/main.js`]);
    assert.equal(page.reloads, 1);
    assert.equal(page.session.get(KEY), String(tries + 1));
    assert.equal(page.message(), null);
  }
});

test('does not reload when the page starts during the wait', async () => {
  const page = openPage({ onWait: ({ dataset }) => { dataset.started = ''; } });
  await page.parsed();
  assert.equal(page.reloads, 0);
  assert.equal(page.message(), null);
  assert.equal(page.session.size, 0);
});

test('shows the error and its file when the tries are used up, also after an unrelated error', async () => {
  const page = openPage({ tries: 3 });
  page.error(UNRELATED);
  page.error({ message: 'SyntaxError: no export', filename: `${FOLDER}js/ui/play.js`, lineno: 3 });
  await page.parsed();
  assert.equal(page.reloads, 0);
  assert.equal(page.message(), 'Technical details: Error: x (index.html:7); SyntaxError: no export (js/ui/play.js:3)');
  assert.equal(page.session.size, 0);
});

test('names the files that could not be loaded', async () => {
  const resources = [
    { name: `${FOLDER}js/main.js`, responseStatus: 200 },
    { name: `${FOLDER}js/ui/play.js`, responseStatus: 404 },
  ];
  const page = openPage({ tries: 3, resources });
  page.error({ target: { localName: 'script', src: `${FOLDER}js/main.js` } });
  page.error({ target: { localName: 'img', src: 'https://other.example/x.png' } });
  await page.parsed();
  assert.equal(page.message(), 'Technical details: Couldn’t load js/main.js; js/ui/play.js: HTTP 404');
});

test('shows the message at once when offline', async () => {
  const page = openPage({ offline: true });
  await page.parsed();
  assert.equal(page.reloads, 0);
  assert.notEqual(page.message(), null);
});
