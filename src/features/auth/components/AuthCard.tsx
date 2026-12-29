import type { ReactNode } from 'react';
import { GlassCard } from '@/design-system/daylight';
import { Appear } from '@/features/workout/components/Appear';
import { Shake } from './Shake';

/** The glass card that holds the fields of a page. */
export function AuthCard({
  children,
  order = 1,
  shake = 0,
}: {
  children: ReactNode;
  order?: number;
  /** Goes up by one each time something in the card was not right. */
  shake?: number;
}) {
  return (
    <Appear order={order}>
      <Shake count={shake}>
        <GlassCard style={{ padding: 18, gap: 16 }}>{children}</GlassCard>
      </Shake>
    </Appear>
  );
}
