import type { ReactNode } from 'react';
import { GlassCard } from '@/design-system/daylight';

/**
 * The one glass card that holds a whole list of rows (Today's "Rest of today", Plan's Anytime):
 * radius 26, 7 pt padding. The rows are not boxes of their own; one lifted row sits inside it.
 */
export function RowBox({ children }: { children: ReactNode }) {
  return (
    <GlassCard radius={26} style={{ padding: 7 }} testID="list-card">
      {children}
    </GlassCard>
  );
}
