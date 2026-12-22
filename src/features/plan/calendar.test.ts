import { dateTitle, localeFirstDay, shiftDate, weekOf } from './calendar';

test('shiftDate moves by calendar days across months, years and leap days', () => {
  expect(shiftDate('2026-12-29', 7)).toBe('2027-01-05');
  expect(shiftDate('2027-01-03', -7)).toBe('2026-12-27');
  expect(shiftDate('2028-02-24', 7)).toBe('2028-03-02');
  expect(shiftDate('2026-03-08', 1)).toBe('2026-03-09'); // no clock arithmetic
});

test('shiftDate refuses dates outside 0001-01-01 to 9999-12-31', () => {
  expect(shiftDate('0001-01-03', -7)).toBeUndefined();
  expect(shiftDate('0001-01-08', -7)).toBe('0001-01-01');
  expect(shiftDate('9999-12-28', 7)).toBeUndefined();
  expect(shiftDate('9999-12-24', 7)).toBe('9999-12-31');
});

test('weekOf gives seven days from the first day of the week', () => {
  // Tuesday 2026-12-22.
  expect(weekOf('2026-12-22', 0)).toEqual([
    '2026-12-20',
    '2026-12-21',
    '2026-12-22',
    '2026-12-23',
    '2026-12-24',
    '2026-12-25',
    '2026-12-26',
  ]);
  expect(weekOf('2026-12-22', 1)[0]).toBe('2026-12-21');
  expect(weekOf('2026-12-27', 1)[0]).toBe('2026-12-21'); // a Sunday ends a Monday week
  expect(weekOf('2026-12-20', 0)[0]).toBe('2026-12-20');
});

test('weekOf leaves out days beyond the accepted dates', () => {
  const week = weekOf('0001-01-02', 0); // a Tuesday
  expect(week.filter(Boolean).length).toBeLessThan(7);
  expect(week.filter(Boolean)[0]).toBe('0001-01-01');
});

test('localeFirstDay knows Sunday and Monday weeks, and falls back to Sunday', () => {
  expect(localeFirstDay('en-US')).toBe(0);
  expect(localeFirstDay('not a locale at all')).toBe(0);
  if ((new Intl.Locale('de-DE') as { weekInfo?: unknown }).weekInfo)
    expect(localeFirstDay('de-DE')).toBe(1);
});

test('dateTitle names today, tomorrow and yesterday, else the weekday', () => {
  expect(dateTitle('2026-12-22', '2026-12-22', 'en-US')).toBe('Today, Dec 22');
  expect(dateTitle('2026-12-23', '2026-12-22', 'en-US')).toBe('Tomorrow, Dec 23');
  expect(dateTitle('2026-12-21', '2026-12-22', 'en-US')).toBe('Yesterday, Dec 21');
  expect(dateTitle('2026-12-25', '2026-12-22', 'en-US')).toBe('Fri, Dec 25');
  expect(dateTitle('2027-01-01', '2026-12-31', 'en-US')).toBe('Tomorrow, Jan 1');
});
