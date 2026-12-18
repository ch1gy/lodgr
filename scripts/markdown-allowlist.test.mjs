import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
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

const settings = JSON.parse(readFileSync(path.join(root, '.claude', 'settings.json'), 'utf8'));
const hookCommand = settings.hooks.PreToolUse[0].hooks[0].command;

function workspaceFile(relativePath) {
  const folder = mkdtempSync(path.join(tmpdir(), 'hook-test-'));
  return { folder, file: path.join(folder, relativePath) };
}

test('the configured hook command blocks a disallowed path from another working directory', () => {
  const elsewhere = mkdtempSync(path.join(tmpdir(), 'hook-cwd-'));
  try {
    const result = spawnSync(hookCommand, {
      shell: true,
      cwd: elsewhere,
      env: { ...process.env, CLAUDE_PROJECT_DIR: root },
      input: JSON.stringify({ tool_input: { file_path: path.join(root, 'NOTES.md') } }),
      encoding: 'utf8',
    });
    assert.equal(result.status, 2, result.stderr);
  } finally {
    rmSync(elsewhere, { recursive: true, force: true });
  }
});

test('blocks the .markdown and .mdx extensions', () => {
  assert.equal(runHook(path.join(root, 'NOTES.markdown')).status, 2);
  assert.equal(runHook(path.join(root, 'docs', 'PAGE.MDX')).status, 2);
});

test('blocks a new file reached through a symlinked folder that points into the repo', () => {
  const { folder, file } = workspaceFile(path.join('link', 'EVIL.md'));
  try {
    symlinkSync(path.join(root, 'docs'), path.join(folder, 'link'));
    assert.equal(runHook(file).status, 2);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('allows a markdown file reached through a symlinked folder that points outside the repo', () => {
  const outside = mkdtempSync(path.join(tmpdir(), 'hook-out-'));
  const link = path.join(root, 'docs', `outside-${process.pid}`);
  try {
    symlinkSync(outside, link);
    assert.equal(runHook(path.join(link, 'notes.md')).status, 0);
  } finally {
    rmSync(link, { force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test('blocks a dangling symlink whose target is a disallowed markdown file in the repo', () => {
  const { folder, file } = workspaceFile('alias.txt');
  try {
    symlinkSync(path.join(root, 'NOTES.md'), file);
    assert.equal(runHook(file).status, 2);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('blocks edits to the allowlist file and says the operator changes it', () => {
  const result = runHook(path.join(root, 'scripts', 'markdown-allowlist.txt'));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /operator/);
  assert.equal(runHook('scripts/../scripts/markdown-allowlist.txt').status, 2);
});

test('blocks an edit to the allowlist file made through a symlink', () => {
  const { folder, file } = workspaceFile('alias.txt');
  try {
    symlinkSync(path.join(root, 'scripts', 'markdown-allowlist.txt'), file);
    assert.equal(runHook(file).status, 2);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('the repository check lists .markdown and .mdx files that are not on the allowlist', () => {
  const repo = mkdtempSync(path.join(tmpdir(), 'check-repo-'));
  try {
    mkdirSync(path.join(repo, 'scripts'));
    for (const name of ['check-markdown-allowlist.mjs', 'markdown-allowlist.txt']) {
      copyFileSync(path.join(here, name), path.join(repo, 'scripts', name));
    }
    writeFileSync(path.join(repo, 'a.mdx'), '');
    writeFileSync(path.join(repo, 'b.markdown'), '');
    const git = (...args) => spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
    git('init', '-q');
    git('add', '-A');
    const result = spawnSync('node', ['scripts/check-markdown-allowlist.mjs'], {
      cwd: repo,
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stdout, /not on the allowlist: a\.mdx/);
    assert.match(result.stdout, /not on the allowlist: b\.markdown/);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
