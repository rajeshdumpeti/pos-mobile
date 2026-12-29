import type { ReminderRequest, ReminderType } from '@/lib/reminders';
import { REMIND_AFTER_MS, breakEndsAt, endsAt, type Focus } from './timer';

/** The person started the timer, so its end is a time they chose. */
export const FOCUS_REMINDER_TYPE: ReminderType = {
  id: 'focus.timer',
  timing: 'user',
  route: 'local',
  defaultEnabled: true,
  settingsLabel: 'Focus timer',
};
type Entity = 'round' | 'nudge' | 'break';

const words: Record<Entity, { title: string; body: string }> = {
  round: { title: 'Time is up', body: 'Take a break or keep going.' },
  nudge: { title: 'Still there?', body: 'Your time is up. Take a break or keep going.' },
  break: { title: 'Your break is over', body: 'Ready for another round?' },
};
/** A message planned for this very moment would already be too late. */
const LATER_MS = 1_500;

/**
 * Pure. What should be waiting now. When the time is up the phone says it, and once more two minutes
 * later if nobody answered. The break is planned only when it was chosen. `watching` means the Focus
 * screen is open: a step that has just ended is on the screen already. The words never say what the
 * focus is about.
 */
export function focusReminders(
  focus: Focus | null,
  now: number,
  watching: boolean,
  /** Without sound the message still comes, silently. */
  sound = true,
): ReminderRequest[] {
  if (!focus) return [];
  const at = (entityId: Entity, moment: number): ReminderRequest[] => {
    const over = moment <= now;
    if (over && (watching || moment + LATER_MS <= now)) return [];
    return [
      {
        typeId: FOCUS_REMINDER_TYPE.id,
        entityId,
        trigger: { kind: 'at', instant: new Date(over ? moment + LATER_MS : moment).toISOString() },
        ...words[entityId],
        privateBody: 'Your timer in POS has ended.',
        target: { screen: 'focus' },
        ...(sound ? {} : { silent: true }),
      },
    ];
  };
  switch (focus.phase) {
    case 'run': {
      const end = focus.round ? endsAt(focus.round) : undefined;
      return end === undefined ? [] : [...at('round', end), ...at('nudge', end + REMIND_AFTER_MS)];
    }
    case 'up':
      return [...at('round', focus.breakFrom), ...at('nudge', focus.breakFrom + REMIND_AFTER_MS)];
    case 'break':
      return at('break', breakEndsAt(focus));
    case 'again':
      return focus.skipped ? [] : at('break', breakEndsAt(focus));
    default:
      return [];
  }
}
