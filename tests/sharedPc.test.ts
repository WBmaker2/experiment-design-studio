import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isSharedPc, setSharedPc } from '../src/lib/sharedPc';

function memoryLocalStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

beforeEach(() => {
  vi.stubGlobal('window', { localStorage: memoryLocalStorage() });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('shared PC preference', () => {
  it('treats a browser as a personal PC until the teacher checks the box', () => {
    expect(isSharedPc()).toBe(false);
  });

  it('remembers the choice in this browser', () => {
    setSharedPc(true);
    expect(isSharedPc()).toBe(true);
    setSharedPc(false);
    expect(isSharedPc()).toBe(false);
  });
});
