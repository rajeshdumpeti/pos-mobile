import { isProgramsBuildEnabled } from '@/config/env';
import { targetToRoute } from '@/features/reminders/tapHandling';
import { parseReminderTap } from '@/lib/reminders/tap';
import { REMINDER_DATA_VERSION, REMINDER_ID_PREFIX } from '@/lib/reminders/types';

/** The few places where the rest of the app knows about Programs. */
const original = process.env.EXPO_PUBLIC_PROGRAMS_ENABLED;
afterEach(() => {
  if (original === undefined) delete process.env.EXPO_PUBLIC_PROGRAMS_ENABLED;
  else process.env.EXPO_PUBLIC_PROGRAMS_ENABLED = original;
});

it.each([undefined, '', '1', 'TRUE', 'yes', ' true', 'false'])('is off for %j', (value) => {
  if (value === undefined) delete process.env.EXPO_PUBLIC_PROGRAMS_ENABLED;
  else process.env.EXPO_PUBLIC_PROGRAMS_ENABLED = value;
  expect(isProgramsBuildEnabled()).toBe(false);
});

it('is on only for the exact string "true"', () => {
  process.env.EXPO_PUBLIC_PROGRAMS_ENABLED = 'true';
  expect(isProgramsBuildEnabled()).toBe(true);
});

it('opens the program from a reminder tap, and only for the signed-in account', () => {
  const tap = {
    identifier: `${REMINDER_ID_PREFIX}account-a:programs.check_in:x`,
    data: { v: REMINDER_DATA_VERSION, target: { screen: 'program' } },
  };
  const target = parseReminderTap(tap, 'account-a')!;
  expect(target).toEqual({ screen: 'program' });
  expect(parseReminderTap(tap, 'account-b')).toBeNull();
  expect(targetToRoute(target, '2027-01-18', 'n')).toEqual({ pathname: '/(app)/programs/home' });
});
