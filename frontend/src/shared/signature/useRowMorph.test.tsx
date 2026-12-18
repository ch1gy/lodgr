import { afterEach, describe, expect, it, vi } from 'vitest';
import { shouldMorph } from './useRowMorph';

const click = { metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, button: 0 };

afterEach(() => {
  vi.unstubAllGlobals();
  delete (document as unknown as Record<string, unknown>).startViewTransition;
});

function supportTransitions(reduced: boolean) {
  (document as unknown as Record<string, unknown>).startViewTransition = () => ({ finished: Promise.resolve() });
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
}

describe('shouldMorph', () => {
  it('morphs a plain primary click when transitions are supported', () => {
    supportTransitions(false);
    expect(shouldMorph(click)).toBe(true);
  });
  it.each(['metaKey', 'ctrlKey', 'shiftKey', 'altKey'] as const)('skips a click with %s held', (key) => {
    supportTransitions(false);
    expect(shouldMorph({ ...click, [key]: true })).toBe(false);
  });
  it('skips a middle or secondary click', () => {
    supportTransitions(false);
    expect(shouldMorph({ ...click, button: 1 })).toBe(false);
  });
  it('skips under reduced motion', () => {
    supportTransitions(true);
    expect(shouldMorph(click)).toBe(false);
  });
  it('skips where the browser has no view transitions', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    expect(shouldMorph(click)).toBe(false);
  });
});
