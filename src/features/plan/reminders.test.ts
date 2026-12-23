import {
  ITEM_REMINDER_TYPE,
  alertRecordFor,
  hasFutureStart,
  itemReminderRequest,
  type ReminderItem,
} from './reminders';

const ZONE = 'America/New_York';
const NOW = Date.parse('2026-06-10T14:00:00.000Z'); // 10:00 local
const MIN = 60_000;
const iso = (ms: number) => new Date(ms).toISOString();
const item = (startOffsetMin: number | null, over: Partial<ReminderItem> = {}): ReminderItem => ({
  id: 'i1',
  title: 'Dentist',
  scheduled_start_at: startOffsetMin === null ? null : iso(NOW + startOffsetMin * MIN),
  completed_at: null,
  ...over,
});
const ctx = (over = {}) => ({ now: NOW, zone: ZONE, ...over });

describe('itemReminderRequest', () => {
  it('uses the exact wording 15 minutes before', () => {
    const r = itemReminderRequest(item(60), ctx());
    expect(r).toMatchObject({
      typeId: 'plan.item_starting_soon',
      entityId: 'i1',
      title: 'Starting soon',
      body: '"Dentist" starts in 15 minutes.',
      privateBody: 'An item in your plan starts in 15 minutes.',
      target: { screen: 'plan_item', itemId: 'i1' },
      trigger: { kind: 'at', instant: iso(NOW + 45 * MIN) },
    });
  });

  it('alerts at the start time with less than 15 minutes to go', () => {
    const r = itemReminderRequest(item(10), ctx());
    expect(r).toMatchObject({
      body: '"Dentist" starts now.',
      privateBody: 'An item in your plan starts now.',
      trigger: { kind: 'at', instant: iso(NOW + 10 * MIN) },
    });
  });

  it('treats exactly 15 minutes as "starts now"', () => {
    expect(itemReminderRequest(item(15), ctx())?.body).toBe('"Dentist" starts now.');
    expect(itemReminderRequest(item(16), ctx())?.body).toBe('"Dentist" starts in 15 minutes.');
  });

  it('is a user-timed, local type that is on by default', () => {
    expect(ITEM_REMINDER_TYPE).toMatchObject({
      timing: 'user',
      route: 'local',
      defaultEnabled: true,
    });
  });

  it('gives nothing for completed, unscheduled or past items', () => {
    expect(itemReminderRequest(item(60, { completed_at: iso(NOW) }), ctx())).toBeNull();
    expect(itemReminderRequest(item(null), ctx())).toBeNull();
    expect(itemReminderRequest(item(-5), ctx())).toBeNull();
    expect(itemReminderRequest(item(0), ctx())).toBeNull();
  });

  it('covers today and the next 6 local days, not the 7th', () => {
    const day = 24 * 60;
    expect(itemReminderRequest(item(6 * day), ctx())).not.toBeNull();
    expect(itemReminderRequest(item(7 * day), ctx())).toBeNull();
  });

  it('decides the window in the phone zone, not UTC', () => {
    // 10:00 local. 23:30 local on day +6 is 03:30Z on day +7.
    const lateDay6 = Date.parse('2026-06-17T03:30:00.000Z');
    expect(itemReminderRequest(item((lateDay6 - NOW) / MIN), ctx())).not.toBeNull();
    const earlyDay7 = Date.parse('2026-06-17T04:30:00.000Z'); // 00:30 local on day +7
    expect(itemReminderRequest(item((earlyDay7 - NOW) / MIN), ctx())).toBeNull();
  });

  describe('one alert per start time', () => {
    const start = item(10).scheduled_start_at as string;
    it('no second alert once the first alert time has passed', () => {
      // Alerted 15 minutes before; now it is 10 minutes before: no "starts now" on top.
      const now = NOW;
      const record = { itemId: 'i1', start, alertAt: iso(now - 5 * MIN) };
      expect(itemReminderRequest(item(10), ctx({ record }))).toBeNull();
    });
    it('editing only the title after the alert gives no second alert', () => {
      const record = { itemId: 'i1', start, alertAt: iso(NOW - MIN) };
      expect(itemReminderRequest({ ...item(10), title: 'New title' }, ctx({ record }))).toBeNull();
    });
    it('keeps a waiting alert (alert time still ahead) and updates its text', () => {
      const record = { itemId: 'i1', start, alertAt: iso(NOW + 10 * MIN) };
      const r = itemReminderRequest({ ...item(10), title: 'New title' }, ctx({ record }));
      expect(r?.body).toBe('"New title" starts now.');
    });
    it('a changed start time may alert again', () => {
      const record = { itemId: 'i1', start, alertAt: iso(NOW - MIN) };
      expect(itemReminderRequest(item(40), ctx({ record }))).not.toBeNull();
    });
    it('a record for another item does not block', () => {
      const record = { itemId: 'other', start, alertAt: iso(NOW - MIN) };
      expect(itemReminderRequest(item(10), ctx({ record }))).not.toBeNull();
    });
  });
});

describe('helpers', () => {
  it('hasFutureStart', () => {
    expect(hasFutureStart(item(5), NOW)).toBe(true);
    expect(hasFutureStart(item(-5), NOW)).toBe(false);
    expect(hasFutureStart(item(null), NOW)).toBe(false);
  });
  it('alertRecordFor keeps ids and times only', () => {
    const it = item(60);
    const req = itemReminderRequest(it, ctx());
    expect(alertRecordFor(it, req!)).toEqual({
      itemId: 'i1',
      start: iso(NOW + 60 * MIN),
      alertAt: iso(NOW + 45 * MIN),
    });
  });
});
