import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ESLint } from 'eslint';
import stylelint from 'stylelint';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const eslint = new ESLint({ cwd: root });

async function jsRules(code: string, file = 'src/shared/ui/Fixture.tsx'): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: join(root, file) });
  return result.messages.map((m) => `${m.ruleId}: ${m.message}`);
}

async function cssProblems(code: string, file = 'src/shared/ui/Fixture.module.css'): Promise<string[]> {
  const out = await stylelint.lint({ code, codeFilename: join(root, file), configFile: join(root, 'stylelint.config.js') });
  return out.results.flatMap((r) => r.warnings.map((w) => w.rule));
}

describe('eslint rules for src/shared and src/features', () => {
  it('rejects a raw hex colour string', async () => {
    expect(await jsRules("export const c = '#c8322a';\n")).toContainEqual(expect.stringContaining('no-restricted-syntax'));
  });
  it('rejects a style prop with a real CSS property', async () => {
    const code = "export const A = () => <div style={{ width: 4 }} />;\n";
    expect(await jsRules(code)).toContainEqual(expect.stringContaining('only set CSS variables'));
  });
  it('rejects a style prop that is not an inline object', async () => {
    const code = "const s = { '--a': 1 };\nexport const A = () => <div style={s} />;\n";
    expect(await jsRules(code)).toContainEqual(expect.stringContaining('inline object of CSS variables'));
  });
  it('allows a style prop that only sets CSS variables', async () => {
    const code = "export const A = () => <div style={{ '--digit': 3 }} />;\n";
    expect(await jsRules(code)).toEqual([]);
  });
  it('rejects the literal KES outside tests and allows it in tests', async () => {
    const code = "export const currency = 'KES';\n";
    expect(await jsRules(code)).toContainEqual(expect.stringContaining('hard-codes a currency'));
    expect(await jsRules(code, 'src/shared/ui/Fixture.test.tsx')).toEqual([]);
  });
  it.each(['sonner', 'vaul', 'radix-ui', '@radix-ui/react-dialog', 'cmdk'])('rejects an import of %s', async (name) => {
    const messages = await jsRules(`import x from '${name}';\nexport default x;\n`);
    expect(messages).toContainEqual(expect.stringContaining('no-restricted-imports'));
  });
  it('rejects a Base UI import inside src/features', async () => {
    const messages = await jsRules("import { Dialog } from '@base-ui/react/dialog';\nexport default Dialog;\n", 'src/features/tickets/Fixture.tsx');
    expect(messages).toContainEqual(expect.stringContaining('no-restricted-imports'));
  });
  it('rejects an unlabelled interactive element through jsx-a11y', async () => {
    const messages = await jsRules('export const A = () => <img src="x.png" />;\n');
    expect(messages).toContainEqual(expect.stringContaining('jsx-a11y/alt-text'));
  });
});

describe('stylelint rules for the new folders', () => {
  it('accepts a module that reads only tokens', async () => {
    const css = '.a {\n  color: var(--color-text);\n  padding: var(--space-3) 0;\n  border: var(--border-width) solid var(--color-border);\n}\n';
    expect(await cssProblems(css)).toEqual([]);
  });
  it('rejects a raw hex colour', async () => {
    expect(await cssProblems('.a {\n  color: #c8322a;\n}\n')).toContain('color-no-hex');
  });
  it('rejects px, ms and s units', async () => {
    const rules = await cssProblems('.a {\n  width: 12px;\n  transition: opacity 120ms ease;\n  animation-delay: 1s;\n}\n');
    expect(rules.filter((r) => r === 'unit-disallowed-list').length).toBe(3);
  });
  it('allows px only in min-width and max-width media queries', async () => {
    expect(await cssProblems('@media (min-width: 768px) {\n  .a {\n    display: none;\n  }\n}\n')).toEqual([]);
  });
  it('rejects rgb and a named colour', async () => {
    const rules = await cssProblems('.a {\n  color: rgb(0 0 0);\n  background: red;\n}\n');
    expect(rules).toContain('function-disallowed-list');
    expect(rules).toContain('color-named');
  });
  it('rejects a literal value where a token is required', async () => {
    const rules = await cssProblems('.a {\n  padding: 1rem;\n  font-size: 1rem;\n  z-index: 5;\n}\n');
    expect(rules.filter((r) => r === 'scale-unlimited/declaration-strict-value').length).toBe(3);
  });
  it('rejects outline none', async () => {
    expect(await cssProblems('.a:focus-visible {\n  outline: none;\n}\n')).toContain('declaration-property-value-disallowed-list');
  });
});
