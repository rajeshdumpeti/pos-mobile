import type { Water } from './types';

/** Synthetic data for tests. Monday January 18, 2027. */
export function waterFixture(filled: readonly number[] = [], changes: Partial<Water> = {}): Water {
  const counts = [6, 8, 5, 8, 7, 8, filled.length];
  return {
    contract_version: '1.0',
    local_date: '2027-01-18',
    glass_count: 8,
    filled_glasses: [...filled],
    days: counts.map((filled_count, index) => ({
      local_date: `2027-01-${12 + index}`,
      filled_count,
    })),
    has_history: true,
    ...changes,
  };
}
