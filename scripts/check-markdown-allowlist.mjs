import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

const allowed = readFileSync(path.join(here, 'markdown-allowlist.txt'), 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line !== '');

const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
  .split('\0')
  .filter((file) => /\.(md|markdown|mdx)$/i.test(file));

const extras = tracked.filter((file) => !allowed.includes(file));
const missing = allowed.filter((file) => !tracked.includes(file));

for (const file of extras) console.log(`not on the allowlist: ${file}`);
for (const file of missing) console.log(`on the allowlist but not tracked: ${file}`);

if (extras.length > 0 || missing.length > 0) {
  process.exit(1);
}
console.log(`markdown files match the allowlist (${allowed.length})`);
