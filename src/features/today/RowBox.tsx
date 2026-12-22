import type { ReactNode } from 'react';
import { GlassCard } from '@/design-system/daylight';

/** One list row in its own rounded box. Rows are separate boxes with a gap, never one block. */
export function RowBox({ children }: { children: ReactNode }) {
  return (
    <GlassCard radius={20} style={{ overflow: 'hidden' }}>
      {children}
    </GlassCard>
  );
}
