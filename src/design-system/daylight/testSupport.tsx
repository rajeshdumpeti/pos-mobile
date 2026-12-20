import { render } from '@testing-library/react-native';
import React from 'react';

import { ThemeProvider } from '@/design-system/theme';

import { getDaylightTokens, type DaylightMode } from './tokens';

export const daylightModes: DaylightMode[] = ['light', 'dark'];

/** Renders under the real ThemeProvider in a fixed mode. Test-only helper. */
export function renderDaylight(element: React.ReactElement, mode: DaylightMode = 'light') {
  const wrap = (child: React.ReactElement) => (
    <ThemeProvider preference={mode}>{child}</ThemeProvider>
  );
  const view = render(wrap(element));
  return { ...view, rerender: (next: React.ReactElement) => view.rerender(wrap(next)) };
}

export function tokensFor(mode: DaylightMode) {
  return getDaylightTokens(mode);
}
