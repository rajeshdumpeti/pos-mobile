import type { ReminderRequest, ReminderType } from '@/lib/reminders';
import { breakEndsAt, breakFor, endsAt, type Focus } from './timer';

/** The person started the timer, so its end is a time they chose. */
export const FOCUS_REMINDER_TYPE: ReminderType = {
  id: 'focus.timer',
  timing: 'user',
  route: 'local',
  defaultEnabled: true,
  settingsLabel: 'Focus timer',
};
type Entity = 'round' | 'break';

const words: Record<Entity, { title: string; body: string }> = {
  round: { title: 'Time is up', body: 'Well done. Take a short break.' },
  break: { title: 'Your break is over', body: 'Ready for another round?' },
};
/** The Focus screen says it itself. It gets this much time to take the reminder back. */
const LATER_MS = 1_500;

/**
 * Pure. What should be waiting now. A break starts by itself, also while the phone is locked, so its
 * end is planned together with the end of the round. `watching` means the Focus screen is open: then
 * a step that has just ended is on the screen and needs no message. The words never say what the
 * focus is about.
 */
export function focusReminders(
  focus: Focus | null,
  now: number,
  watching: boolean,
): ReminderRequest[] {
  if (!focus) return [];
  const at = (entityId: Entity, moment: number): ReminderRequest[] =>
    moment <= now && (watching || moment + LATER_MS <= now)
      ? []
      : [
          {
            typeId: FOCUS_REMINDER_TYPE.id,
            entityId,
            trigger: { kind: 'at', instant: new Date(moment + LATER_MS).toISOString() },
            ...words[entityId],
            privateBody: 'Your timer in POS has ended.',
            target: { screen: 'focus' },
          },
        ];
  switch (focus.phase) {
    case 'run': {
      const end = focus.round ? endsAt(focus.round) : undefined;
      return end === undefined
        ? []
        : [...at('round', end), ...at('break', end + breakFor(focus.round!.minutes))];
    }
    case 'break':
      return [...at('round', focus.breakFrom), ...at('break', breakEndsAt(focus))];
    case 'again':
      return focus.skipped ? [] : at('break', breakEndsAt(focus));
    default:
      return [];
  }
}
