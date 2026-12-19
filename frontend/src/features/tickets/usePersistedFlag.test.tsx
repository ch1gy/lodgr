import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { usePersistedFlag } from './usePersistedFlag';

describe('usePersistedFlag', () => {
  beforeEach(() => localStorage.clear());

  it('starts from the stored value', () => {
    localStorage.setItem('k', '1');
    const { result } = renderHook(() => usePersistedFlag('k'));
    expect(result.current[0]).toBe(true);
  });

  it('writes every change to storage', () => {
    const { result } = renderHook(() => usePersistedFlag('k'));
    act(() => result.current[1](true));
    expect(localStorage.getItem('k')).toBe('1');
    act(() => result.current[1]((prev) => !prev));
    expect(localStorage.getItem('k')).toBe('0');
    expect(result.current[0]).toBe(false);
  });

  it('defaults to false when storage throws', () => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error('blocked');
    };
    try {
      const { result } = renderHook(() => usePersistedFlag('k'));
      expect(result.current[0]).toBe(false);
    } finally {
      Storage.prototype.getItem = original;
    }
  });
});
