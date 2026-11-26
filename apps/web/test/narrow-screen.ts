import { vi } from 'vitest';

const NARROW_QUERY = '(max-width: 47.99em)';

export function simulateNarrowScreen(): () => void {
  const original = window.matchMedia;
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query === NARROW_QUERY,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));

  return () => {
    window.matchMedia = original;
  };
}
