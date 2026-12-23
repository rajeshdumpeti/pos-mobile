import { wallTimeCandidates } from '@/features/today/presentation';
import { parseGapStart } from './gapStart';

const NY = 'America/New_York';
const now = new Date('2026-12-22T15:00:00Z'); // 10:00 AM in New York
const at = (date: string, clock: string) => wallTimeCandidates(date, clock, NY)[0]!;

describe('parseGapStart', () => {
  it('accepts a future start on the selected date', () => {
    const start = at('2026-12-22', '13:30');
    expect(
      parseGapStart({ origin: 'plan', selectedDate: '2026-12-22', startAt: start }, NY, now),
    ).toEqual({ context: { origin: 'plan', selectedDate: '2026-12-22' }, start });
  });
  it('no startAt keeps the plain context', () => {
    expect(parseGapStart({ origin: 'plan', selectedDate: '2026-12-22' }, NY, now)).toEqual({
      context: { origin: 'plan', selectedDate: '2026-12-22' },
    });
  });
  it.each([
    ['garbage', 'tomorrow-ish'],
    ['a number', 42],
    ['no offset', '2026-12-22T13:30:00'],
    ['a different offset from the zone', '2026-12-22T13:30:00+09:00'],
    ['another date', at('2026-12-23', '13:30')],
    ['already past', at('2026-12-22', '09:00')],
  ])('%s opens New item as for today', (_name, startAt) => {
    expect(parseGapStart({ origin: 'plan', selectedDate: '2026-12-22', startAt }, NY, now)).toEqual(
      {},
    );
  });
  it('a start with no valid date or zone opens as for today', () => {
    const startAt = at('2026-12-22', '13:30');
    expect(parseGapStart({ origin: 'plan', selectedDate: 'nope', startAt }, NY, now)).toEqual({});
    expect(
      parseGapStart({ origin: 'plan', selectedDate: '2026-12-22', startAt }, undefined, now),
    ).toEqual({});
  });
});
