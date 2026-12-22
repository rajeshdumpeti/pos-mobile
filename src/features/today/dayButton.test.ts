import { dayButtonLabel } from './dayButton';

const NY = 'America/New_York';

describe('dayButtonLabel', () => {
  // 2026-12-22 is a Tuesday.
  const noon = new Date('2026-12-22T17:00:00Z'); // 12:00 in New York

  test('names today, tomorrow, then the weekday up to six days ahead, then a short date', () => {
    expect(dayButtonLabel('2026-12-22', NY, noon)).toBe('Add to today');
    expect(dayButtonLabel('2026-12-23', NY, noon)).toBe('Add to tomorrow');
    expect(dayButtonLabel('2026-12-24', NY, noon)).toBe('Add to Thursday');
    expect(dayButtonLabel('2026-12-28', NY, noon)).toBe('Add to Monday');
    // Six days ahead is the last weekday name; seven would repeat today's weekday.
    expect(dayButtonLabel('2026-12-28', NY, noon)).toBe('Add to Monday');
    expect(dayButtonLabel('2026-12-29', NY, noon)).toBe('Add to Dec 29');
    expect(dayButtonLabel('2027-01-04', NY, noon)).toBe('Add to Jan 4');
  });

  test('a day in the past is named by its date', () => {
    expect(dayButtonLabel('2026-12-21', NY, noon)).toBe('Add to Dec 21');
  });

  test('across midnight in the draft zone the word changes at local midnight', () => {
    const justBefore = new Date('2026-12-23T04:59:59Z'); // 23:59:59 on Dec 22 in New York
    const justAfter = new Date('2026-12-23T05:00:00Z'); // 00:00:00 on Dec 23 in New York
    expect(dayButtonLabel('2026-12-23', NY, justBefore)).toBe('Add to tomorrow');
    expect(dayButtonLabel('2026-12-23', NY, justAfter)).toBe('Add to today');
    expect(dayButtonLabel('2026-12-24', NY, justAfter)).toBe('Add to tomorrow');
  });

  test('the same moment is a different day in a different time zone', () => {
    const moment = new Date('2026-12-23T03:30:00Z'); // 22:30 Dec 22 in New York, 12:30 Dec 23 in Tokyo
    expect(dayButtonLabel('2026-12-23', NY, moment)).toBe('Add to tomorrow');
    expect(dayButtonLabel('2026-12-23', 'Asia/Tokyo', moment)).toBe('Add to today');
    expect(dayButtonLabel('2026-12-23', 'Pacific/Auckland', moment)).toBe('Add to today');
    expect(dayButtonLabel('2026-12-22', 'Pacific/Auckland', moment)).toBe('Add to Dec 22');
  });

  test('works over a clock change', () => {
    const before = new Date('2027-03-13T17:00:00Z'); // Saturday, the day before US clocks go forward
    expect(dayButtonLabel('2027-03-14', NY, before)).toBe('Add to tomorrow');
    expect(dayButtonLabel('2027-03-15', NY, before)).toBe('Add to Monday');
  });

  test('works over a year end', () => {
    const newYearsEve = new Date('2026-12-31T20:00:00Z');
    expect(dayButtonLabel('2027-01-01', NY, newYearsEve)).toBe('Add to tomorrow');
    expect(dayButtonLabel('2027-01-02', NY, newYearsEve)).toBe('Add to Saturday');
  });
});
