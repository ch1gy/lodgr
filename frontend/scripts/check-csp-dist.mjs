import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'assets');

const patterns = [
  { name: 'createElement("style")', re: /createElement\(\s*["'`]style["'`]\s*\)/g },
  { name: 'insertRule', re: /insertRule/g },
  { name: '__insertCSS', re: /__insertCSS/g },
  { name: 'jsx("style"', re: /jsxs?\(\s*["'`]style["'`]/g },
];

const BASE_UI_ELEMENT = 'precedence:"base-ui:';
const LOOKAHEAD = 160;

const files = readdirSync(dist).filter((f) => f.endsWith('.js'));
if (files.length === 0) {
  console.error(`check-csp-dist: no .js files in ${dist}`);
  process.exit(2);
}

const violations = [];
let gated = 0;

for (const file of files) {
  const text = readFileSync(join(dist, file), 'utf8');
  for (const { name, re } of patterns) {
    for (const match of text.matchAll(re)) {
      const after = text.slice(match.index, match.index + LOOKAHEAD);
      if (name === 'jsx("style"' && after.includes(BASE_UI_ELEMENT)) {
        gated++;
        continue;
      }
      const snippet = text.slice(Math.max(0, match.index - 60), match.index + 80).replace(/\s+/g, ' ');
      violations.push(`${file}: ${name} at ${match.index}: …${snippet}…`);
    }
  }
}

if (violations.length > 0) {
  console.error(`check-csp-dist: ${violations.length} runtime style injection(s) in the production bundle:`);
  for (const v of violations) console.error(`  ${v}`);
  process.exit(1);
}

console.log(`check-csp-dist: ok (${files.length} js file(s), ${gated} Base UI style element(s) allowed, CSPProvider disableStyleElements suppresses them at runtime)`);
