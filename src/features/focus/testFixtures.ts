import type { FocusView } from './types';

const days = ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21'];
export function focusFixture(over: Partial<FocusView> = {}): FocusView {
  return {
    contract_version: '1.0',
    local_date: '2026-12-22',
    days: [...days, '2026-12-22'].map((local_date) => ({
      local_date,
      focused_seconds: 0,
      round_count: 0,
    })),
    rounds: [],
    recent_titles: [],
    ...over,
  };
}
