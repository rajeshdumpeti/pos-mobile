import { endsLabel, friendlyDate, friendlyTime, wallTimeCandidates } from './presentation';
import { timestampMatchesZone } from './time';
test('friendly dates use actual calendar facts and Today remains only a display label', () => {
  expect(friendlyDate('2026-10-02', 'America/New_York', '2026-10-02')).toBe('Today');
  expect(friendlyDate('2026-10-03', 'America/New_York', '2026-10-02')).toBe('Tomorrow');
  expect(friendlyDate('2026-10-07', 'America/New_York', '2026-10-02')).toBe('Wed, Oct 7');
  expect(friendlyTime('2026-10-02T22:30:00Z', 'America/New_York')).toBe('6:30 PM');
});
test.each([
  ['2026-03-08', '02:30', 'America/New_York', 0],
  ['2026-11-01', '01:30', 'America/New_York', 2],
  ['2026-10-25', '02:30', 'Europe/Paris', 2],
  ['2026-10-02', '18:30', 'Asia/Kathmandu', 1],
  ['2026-10-02', '18:30', 'Australia/Lord_Howe', 1],
] as const)('native wall intent %s %s in %s has %i valid choices', (date, time, zone, count) => {
  const matches = wallTimeCandidates(date, time, zone);
  expect(matches).toHaveLength(count);
  expect(matches.every((value) => timestampMatchesZone(value, zone))).toBe(true);
});

describe('endsLabel', () => {
  const zone = 'America/New_York';
  const now = new Date('2026-12-22T15:00:00Z'); // Tuesday Dec 22, 10:00 in New York
  const at = (hh: string, day = '22') => `2026-12-${day}T${hh}:00-05:00`;
  it('is just the time when the item ends on its start day', () => {
    expect(endsLabel(at('15:00'), at('17:30'), zone, now)).toBe('5:30 PM');
  });
  it('says tomorrow when it ends the next day', () => {
    expect(endsLabel(at('15:00'), at('12:00', '23'), zone, now)).toBe('tomorrow, 12:00 PM');
  });
  it('gives the date for a later day', () => {
    expect(endsLabel(at('15:00'), at('12:00', '26'), zone, now)).toBe('Dec 26, 12:00 PM');
  });
  it('compares the days in the item time zone, not the phone zone', () => {
    // 23:30 to 00:30 across midnight in Tokyo, the 22nd to the 23rd there.
    expect(
      endsLabel('2026-12-22T23:30:00+09:00', '2026-12-23T00:30:00+09:00', 'Asia/Tokyo', now),
    ).toBe('Dec 23, 12:30 AM');
    // The same instants are both on Dec 22 in New York, so only the time shows.
    expect(endsLabel('2026-12-22T23:30:00+09:00', '2026-12-23T00:30:00+09:00', zone, now)).toBe(
      '10:30 AM',
    );
  });
  it('treats "tomorrow" relative to today in the item zone', () => {
    const lateNy = new Date('2026-12-23T04:30:00Z'); // Dec 22, 23:30 in New York, Dec 23 in Tokyo
    expect(endsLabel(at('15:00'), at('12:00', '23'), zone, lateNy)).toBe('tomorrow, 12:00 PM');
  });
  it('shows only the time when the item has no start', () => {
    expect(endsLabel(null, at('12:00', '23'), zone, now)).toBe('12:00 PM');
  });
});
