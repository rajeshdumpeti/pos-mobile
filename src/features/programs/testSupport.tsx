import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/design-system/theme';
import { DraftProvider } from './DraftProvider';

/** Renders a Programs screen with real data hooks. Each test replaces the service underneath. */
export function renderPrograms(screen: ReactElement, mode: 'light' | 'dark' = 'light') {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  const wrap = (child: ReactElement) => (
    <QueryClientProvider client={client}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, right: 0, bottom: 34, left: 0 },
        }}
      >
        <ThemeProvider preference={mode}>
          <DraftProvider>{child}</DraftProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
  const view = render(wrap(screen));
  return { ...view, client, show: (next: ReactElement) => view.rerender(wrap(next)) };
}
