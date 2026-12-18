import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');

const allowed = readFileSync(path.join(root, 'scripts', 'markdown-allowlist.txt'), 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line !== '');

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
  if (typeof filePath !== 'string' || !/\.md$/i.test(filePath)) {
    process.exit(0);
  }
  const relative = path.relative(root, path.resolve(root, filePath));
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    process.exit(0);
  }
  const normalized = relative.split(path.sep).join('/');
  if (allowed.includes(normalized)) {
    process.exit(0);
  }
  process.stderr.write(
    `Blocked: ${normalized} is not on the markdown allowlist (scripts/markdown-allowlist.txt). Put the text in the commit message or in an allowlisted file.\n`,
  );
  process.exit(2);
});
