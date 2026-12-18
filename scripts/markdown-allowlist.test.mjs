import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const hook = path.join(root, '.claude', 'hooks', 'markdown-allowlist.mjs');

function runHook(filePath) {
  return spawnSync('node', [hook], {
    input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path: filePath } }),
    encoding: 'utf8',
  });
}

test('blocks a markdown file that is not on the allowlist', () => {
  const result = runHook(path.join(root, 'NOTES.md'));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /NOTES\.md/);
});

test('blocks a markdown file with an upper-case extension', () => {
  assert.equal(runHook(path.join(root, 'docs', 'EXTRA.MD')).status, 2);
});

test('allows a markdown file on the allowlist', () => {
  assert.equal(runHook(path.join(root, 'README.md')).status, 0);
  assert.equal(runHook(path.join(root, 'docs', 'PRIVACY-NOTICE.md')).status, 0);
});

test('allows a relative path on the allowlist', () => {
  assert.equal(runHook('CLAUDE.md').status, 0);
});

test('allows a file that is not markdown', () => {
  assert.equal(runHook(path.join(root, 'scripts', 'notes.txt')).status, 0);
});

test('allows a markdown file outside the repo', () => {
  assert.equal(runHook('/tmp/elsewhere/notes.md').status, 0);
});

test('blocks a path that climbs out of and back into the repo', () => {
  const result = runHook(path.join(root, 'docs', '..', '..', path.basename(root), 'SNEAKY.md'));
  assert.equal(result.status, 2);
});

test('ignores input that is not JSON', () => {
  const result = spawnSync('node', [hook], { input: 'not json', encoding: 'utf8' });
  assert.equal(result.status, 0);
});
