import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { breakpoints, breakpointValues } from './breakpoints';

const here = dirname(fileURLToPath(import.meta.url));
const srcDir = join(here, '..');
const read = (rel: string) => readFileSync(join(srcDir, rel), 'utf8');

function block(css: string, opener: RegExp): string {
  const match = opener.exec(css);
  if (!match) throw new Error(`no block ${opener}`);
  let depth = 0;
  for (let i = match.index + match[0].length - 1; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return css.slice(match.index + match[0].length, i);
  }
  throw new Error('unbalanced');
}

function declarations(body: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out.set(m[1], m[2].trim());
  return out;
}

const tokens = read('styles/tokens.css');
const root = declarations(block(tokens, /:root\s*\{/));
const dark = declarations(block(tokens, /\[data-theme="dark"\]\s*\{/));
const reduced = declarations(block(block(tokens, /@media \(prefers-reduced-motion: reduce\)\s*\{/), /:root\s*\{/));

const colorRoles = [
  'bg', 'surface', 'surface-raised', 'surface-sunken', 'text', 'text-muted', 'text-faint', 'border', 'border-strong',
  'accent', 'accent-hover', 'on-accent', 'accent-text', 'focus', 'positive', 'caution', 'neutral', 'danger',
  'highlight', 'note', 'scrim',
].map((n) => `--color-${n}`);

const statusAliases = [
  '--status-open', '--status-acknowledged', '--status-pending', '--status-closed',
  '--invoice-draft', '--invoice-sent', '--invoice-paid', '--invoice-void',
  '--sla-ok', '--sla-warn', '--sla-hot', '--sla-over-fill', '--sla-over-text',
];

const typeTokens = [
  '--font-display', '--font-text', '--font-data',
  '--text-xs', '--text-sm', '--text-md', '--text-base', '--text-lg', '--text-xl', '--text-2xl', '--text-display', '--text-money',
  '--leading-tight', '--leading-snug', '--leading-body', '--weight-regular', '--weight-medium', '--weight-strong', '--numeric',
];
const spaceTokens = Array.from({ length: 13 }, (_, i) => `--space-${i}`);
const sizeTokens = [
  '--row-h', '--row-h-mobile', '--control-h-sm', '--control-h-md', '--control-h-lg', '--page-gutter', '--page-gutter-mobile',
  '--content-max', '--measure', '--rail-w', '--rail-w-collapsed', '--pane-w', '--border-width', '--border-width-strong',
  '--focus-width', '--focus-offset', '--icon-sm', '--icon-md', '--touch-min',
];
const otherTokens = [
  '--radius-sm', '--radius-md', '--radius-lg', '--radius-pill', '--shadow-1', '--shadow-2', '--shadow-3',
  '--z-base', '--z-sticky', '--z-rail', '--z-header', '--z-scrim', '--z-dialog', '--z-popover', '--z-toast',
  '--dur-1', '--dur-2', '--dur-3', '--dur-reveal', '--ease-out', '--ease-in-out', '--ease-emphasis', '--stagger-step', '--stagger-max',
  '--bp-sm', '--bp-md', '--bp-lg', '--bp-xl', '--bp-2xl',
];

function channel(c: number): number {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
type Rgb = [number, number, number];
function rgb(hex: string): Rgb {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
}
function luminance(c: Rgb): number {
  return 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
}
function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function mix(fg: Rgb, bg: Rgb, amount: number): Rgb {
  return fg.map((v, i) => Math.round(v * amount + bg[i] * (1 - amount))) as Rgb;
}

function resolver(theme: 'light' | 'dark') {
  const values = new Map(root);
  if (theme === 'dark') for (const [k, v] of dark) values.set(k, v);
  const get = (name: string, depth = 0): string => {
    const v = values.get(name);
    if (v === undefined) throw new Error(`missing ${name}`);
    const ref = /^var\((--[a-z0-9-]+)\)$/.exec(v);
    if (ref && depth < 8) return get(ref[1], depth + 1);
    return v;
  };
  return get;
}

const floors: Array<[string, string, number]> = [
  ['text', 'bg', 7], ['text', 'surface', 7],
  ['text-muted', 'bg', 4.5], ['text-muted', 'surface', 4.5], ['text-muted', 'surface-raised', 4.5], ['text-muted', 'surface-sunken', 4.5],
  ['text-faint', 'bg', 3], ['text-faint', 'surface', 3],
  ['border-strong', 'bg', 3], ['border-strong', 'surface', 3], ['border-strong', 'surface-raised', 3],
  ['on-accent', 'accent', 4.5], ['on-accent', 'accent-hover', 4.5],
  ['accent-text', 'bg', 4.5], ['accent-text', 'surface', 4.5],
  ['focus', 'bg', 3], ['focus', 'surface', 3],
  ['positive', 'bg', 4.5], ['positive', 'surface', 4.5],
  ['caution', 'bg', 4.5], ['caution', 'note', 4.5],
  ['neutral', 'bg', 4.5],
  ['danger', 'bg', 4.5], ['danger', 'surface', 4.5],
  ['text', 'highlight', 4.5],
  ['text', 'note', 4.5], ['text-muted', 'note', 4.5],
];

describe('tokens.css schema', () => {
  it('defines every token on :root', () => {
    const all = [...colorRoles, ...statusAliases, ...typeTokens, ...spaceTokens, ...sizeTokens, ...otherTokens];
    expect(all.filter((n) => !root.has(n))).toEqual([]);
  });

  it('redefines every colour role under [data-theme="dark"]', () => {
    expect(colorRoles.filter((n) => !dark.has(n))).toEqual([]);
  });

  it('writes status aliases as var() references, never a literal', () => {
    for (const n of statusAliases) expect(root.get(n)).toMatch(/^var\(--color-[a-z-]+\)$/);
  });

  it('keeps the scrim an 8-digit hex in both themes', () => {
    expect(root.get('--color-scrim')).toMatch(/^#[0-9a-f]{8}$/i);
    expect(dark.get('--color-scrim')).toMatch(/^#[0-9a-f]{8}$/i);
  });

  it('writes sizes in rem, spaces and breakpoints as specified', () => {
    for (const n of ['--text-xs', '--text-sm', '--text-md', '--text-base', '--text-lg', '--text-xl', '--text-2xl', '--text-display', '--text-money']) {
      expect(root.get(n)).toMatch(/^[0-9.]+rem$/);
    }
    expect(root.get('--space-1')).toBe('2px');
    expect(root.get('--space-12')).toBe('96px');
    expect(root.get('--touch-min')).toBe('44px');
    expect(root.get('--leading-tight')).toBe('1.15');
    expect(root.get('--numeric')).toBe('tabular-nums lining-nums');
  });

  it('zeroes every duration and the stagger under prefers-reduced-motion', () => {
    for (const n of ['--dur-1', '--dur-2', '--dur-3', '--dur-reveal', '--stagger-step']) expect(reduced.get(n)).toBe('0ms');
  });

  for (const theme of ['light', 'dark'] as const) {
    it(`meets every contrast floor in the ${theme} theme`, () => {
      const get = resolver(theme);
      const color = (role: string) => rgb(get(`--color-${role}`));
      const failures: string[] = [];
      for (const [fg, bg, min] of floors) {
        const r = ratio(color(fg), color(bg));
        if (r < min) failures.push(`${fg} on ${bg}: ${r.toFixed(2)} < ${min}`);
      }
      expect(failures).toEqual([]);
    });

    it(`keeps status text at 4.5:1 on its 10% tint in the ${theme} theme`, () => {
      const get = resolver(theme);
      const surface = rgb(get('--color-surface'));
      const failures: string[] = [];
      for (const n of statusAliases.filter((s) => s !== '--sla-over-fill' && s !== '--sla-over-text')) {
        const fg = rgb(get(n));
        const r = ratio(fg, mix(fg, surface, 0.1));
        if (r < 4.5) failures.push(`${n}: ${r.toFixed(2)}`);
      }
      expect(failures).toEqual([]);
    });
  }

  it('keeps white-on-ink pairs readable for the sla over state', () => {
    for (const theme of ['light', 'dark'] as const) {
      const get = resolver(theme);
      expect(ratio(rgb(get('--sla-over-fill')), rgb(get('--sla-over-text')))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('breakpoints', () => {
  it('agree between tokens.css and breakpoints.ts', () => {
    for (const [name, px] of Object.entries(breakpoints)) expect(root.get(`--bp-${name}`)).toBe(`${px}px`);
  });

  it('are the only @media widths used under src/shared and src/features', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      let entries: string[] = [];
      try {
        entries = readdirSync(dir);
      } catch {
        return;
      }
      for (const e of entries) {
        const full = join(dir, e);
        if (statSync(full).isDirectory()) walk(full);
        else if (full.endsWith('.css')) files.push(full);
      }
    };
    walk(join(srcDir, 'shared'));
    walk(join(srcDir, 'features'));
    expect(files.length).toBeGreaterThan(5);
    const offenders: string[] = [];
    for (const f of files) {
      const css = readFileSync(f, 'utf8');
      for (const m of css.matchAll(/@media[^{]*\((?:min|max)-width:\s*([0-9.]+)px\)/g)) {
        if (!breakpointValues.includes(Number(m[1]))) offenders.push(`${f}: ${m[1]}px`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe('legacy-aliases.css hands the legacy colour names to the role tokens', () => {
  const aliases = read('styles/legacy-aliases.css');
  const aliasRoot = declarations(block(aliases, /:root\s*\{/));
  const legacyColours = ['--cream', '--ink', '--ink-soft', '--mid', '--rule', '--red', '--green', '--amber', '--slate'];

  it('defines every legacy colour as a reference to a colour role', () => {
    for (const name of legacyColours) expect(aliasRoot.get(name)).toMatch(/^var\(--color-[a-z-]+\)$/);
  });

  it('has no theme-specific override, so one mapping serves both themes', () => {
    expect(aliases).not.toMatch(/data-theme/);
  });

  for (const theme of ['light', 'dark'] as const) {
    it(`keeps legacy text readable on the legacy ground in the ${theme} theme`, () => {
      const get = resolver(theme);
      const resolve = (name: string) => {
        const ref = /^var\((--[a-z0-9-]+)\)$/.exec(aliasRoot.get(name) ?? '');
        return rgb(get(ref![1]));
      };
      expect(ratio(resolve('--ink'), resolve('--cream'))).toBeGreaterThanOrEqual(7);
      expect(ratio(resolve('--mid'), resolve('--cream'))).toBeGreaterThanOrEqual(4.5);
      expect(ratio(resolve('--red'), resolve('--cream'))).toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe('the one named contrast exemption', () => {
  it('lists the accent as a fill in the light theme, never as text on the ground', () => {
    const get = resolver('light');
    const accentOnBg = ratio(rgb(get('--color-accent')), rgb(get('--color-bg')));
    expect(accentOnBg).toBeLessThan(3);
    expect(ratio(rgb(get('--color-on-accent')), rgb(get('--color-accent')))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(rgb(get('--color-accent-text')), rgb(get('--color-bg')))).toBeGreaterThanOrEqual(4.5);
  });

  it('holds the accent above 3:1 on the ground in the dark theme', () => {
    const get = resolver('dark');
    expect(ratio(rgb(get('--color-accent')), rgb(get('--color-bg')))).toBeGreaterThanOrEqual(3);
  });
});
