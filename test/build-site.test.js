import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../scripts/build-site.sh', import.meta.url));
const INDEX = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

// A repository with one commit per item, each a map from file name to content.
function repository(t, commits) {
  const folder = mkdtempSync(join(tmpdir(), 'qwirkle-build-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  // Git sets these when the tests run from a hook, and they would point at the real repository.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
  const options = { cwd: folder, env, encoding: 'utf8', stdio: 'pipe' };
  const git = (...args) => execFileSync('git', args, options).trim();
  git('init', '--quiet');
  const releases = commits.map((files) => {
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(join(folder, name, '..'), { recursive: true });
      writeFileSync(join(folder, name), content);
    }
    git('add', '.');
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false',
      'commit', '--quiet', '--no-verify', '-m', 'Test');
    return `releases/${git('rev-parse', 'HEAD').slice(0, 12)}`;
  });
  const build = () => execFileSync('sh', [SCRIPT, '_site'], options);
  const published = (name) => join(folder, '_site', name);
  return { releases, build, published };
}

const release = (text) => ({
  'index.html': INDEX,
  'css/styles.css': text,
  'js/main.js': text,
  'js/ui/play.js': text,
});

test('publishes the files of the latest and earlier releases in their own folders', (t) => {
  const { releases, build, published } = repository(t, [{ 'README.md': 'x' }, release('old'), release('new')]);
  build();
  assert.ok(!existsSync(published(releases[0])));
  for (const [folder, text] of [[releases[1], 'old'], [releases[2], 'new']]) {
    for (const name of ['css/styles.css', 'js/main.js', 'js/ui/play.js']) {
      assert.equal(readFileSync(published(`${folder}/${name}`), 'utf8'), text);
    }
  }
});

test('points the real index.html at the latest release and changes nothing else', (t) => {
  const { releases, build, published } = repository(t, [release('old'), release('new')]);
  build();
  const html = readFileSync(published('index.html'), 'utf8');
  assert.ok(html.includes(`href="${releases[1]}/css/styles.css"`));
  assert.ok(html.includes(`src="${releases[1]}/js/main.js"`));
  assert.equal(html.replaceAll(`${releases[1]}/`, ''), INDEX);
});

test('fails when index.html does not load the expected files', (t) => {
  const { build } = repository(t, [{ ...release('new'), 'index.html': '<!DOCTYPE html>' }]);
  assert.throws(build, /doesn't point to/);
});
