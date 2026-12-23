import { MORNING_REMINDER_TYPE, morningReminderRequest } from './reminders';

describe('morning reminder', () => {
  it('is a user-timed local type that is on by default', () => {
    expect(MORNING_REMINDER_TYPE).toMatchObject({
      id: 'today.plan_your_day',
      timing: 'user',
      route: 'local',
      defaultEnabled: true,
    });
  });
  it('is daily at 8:00 phone time with the approved words and the Plan today target', () => {
    expect(morningReminderRequest()).toEqual({
      typeId: 'today.plan_your_day',
      entityId: 'daily',
      trigger: { kind: 'daily', hour: 8, minute: 0 },
      title: 'Good morning',
      body: 'Take a minute to plan your day.',
      privateBody: 'Take a minute to plan your day.',
      target: { screen: 'plan_today' },
    });
  });
  it('can be moved for the developer screen only', () => {
    expect(morningReminderRequest({ hour: 9, minute: 5 }).trigger).toEqual({
      kind: 'daily',
      hour: 9,
      minute: 5,
    });
  });
});
