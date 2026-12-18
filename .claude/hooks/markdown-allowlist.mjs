import { lstatSync, readFileSync, readlinkSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = realpathSync(path.resolve(here, '..', '..'));
const allowlistFile = 'scripts/markdown-allowlist.txt';

const allowed = readFileSync(path.join(root, allowlistFile), 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line !== '');

function resolveReal(target, depth = 0) {
  if (depth > 40) return target;
  try {
    return realpathSync(target);
  } catch {
    let stat;
    try {
      stat = lstatSync(target);
    } catch {
      stat = null;
    }
    if (stat?.isSymbolicLink()) {
      return resolveReal(path.resolve(path.dirname(target), readlinkSync(target)), depth + 1);
    }
    const parent = path.dirname(target);
    if (parent === target) return target;
    return path.join(resolveReal(parent, depth + 1), path.basename(target));
  }
}

function block(message) {
  process.stderr.write(`Blocked: ${message}\n`);
  process.exit(2);
}

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  input += chunk;
});
process.stdin.on('end', () => {
  let filePath;
  try {
    filePath = JSON.parse(input)?.tool_input?.file_path;
  } catch {
    process.exit(0);
  }
  if (typeof filePath !== 'string' || filePath === '') {
    process.exit(0);
  }
  const resolved = resolveReal(path.resolve(root, filePath));
  const relative = path.relative(root, resolved);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    process.exit(0);
  }
  const normalized = relative.split(path.sep).join('/');
  if (normalized === allowlistFile) {
    block(`${allowlistFile} changes only when the operator changes it. Ask the operator to edit it.`);
  }
  if (!/\.(md|markdown|mdx)$/i.test(normalized)) {
    process.exit(0);
  }
  if (allowed.includes(normalized)) {
    process.exit(0);
  }
  block(
    `${normalized} is not on the markdown allowlist (${allowlistFile}). Put the text in the commit message or in an allowlisted file.`,
  );
});
