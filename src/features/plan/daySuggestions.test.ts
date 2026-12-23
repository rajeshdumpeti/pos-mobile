import { wallTimeCandidates } from '@/features/today/presentation';
import { freeGaps, toGap, MINUTE_MS } from './freeTime';
import { overlapsWith, suggestTimes } from './daySuggestions';

const NY = 'America/New_York';
const ms = (clock: string, date = '2026-12-23') =>
  Date.parse(wallTimeCandidates(date, clock, NY)[0]!);
const gap = (from: string, to: string) => toGap(ms(from), ms(to), NY);
const clock = (value: number) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: NY,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(value));
const t = (id: string, priority = false) => ({ id, title: id, priority });

describe('suggestTimes', () => {
  it('priorities first, then list order, each in the earliest gap', () => {
    const { suggestions } = suggestTimes([t('a'), t('b', true), t('c')], [gap('09:00', '12:00')]);
    const byId = Object.fromEntries(suggestions.map((s) => [s.id, clock(s.startMs)]));
    expect(byId).toEqual({ b: '09:00', a: '09:30', c: '10:00' });
  });

  it('keeps the list order in the answer', () => {
    const { suggestions } = suggestTimes([t('a'), t('b', true)], [gap('09:00', '12:00')]);
    expect(suggestions.map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('starts on a quarter hour', () => {
    const { suggestions } = suggestTimes([t('a')], [toGap(ms('09:07'), ms('11:00'), NY)]);
    expect(clock(suggestions[0]!.startMs)).toBe('09:15');
  });

  it('skips a gap that is too small after rounding and uses the next one', () => {
    const gaps = [toGap(ms('09:07'), ms('09:40'), NY), gap('11:00', '12:00')];
    expect(clock(suggestTimes([t('a')], gaps).suggestions[0]!.startMs)).toBe('11:00');
  });

  it('never overlaps', () => {
    const { suggestions } = suggestTimes(
      [t('a'), t('b'), t('c'), t('d')],
      [gap('09:00', '10:00'), gap('13:00', '14:00')],
    );
    const starts = suggestions.map((s) => s.startMs).sort((x, y) => x - y);
    for (let i = 1; i < starts.length; i++)
      expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual(30 * MINUTE_MS);
    expect(suggestions).toHaveLength(4);
  });

  it('partial fit: some placed, the rest have no room', () => {
    const result = suggestTimes([t('a'), t('b'), t('c')], [gap('09:00', '10:00')]);
    expect(result.suggestions.map((s) => s.id)).toEqual(['a', 'b']);
    expect(result.noRoom).toEqual(['c']);
  });

  it('no fit at all', () => {
    expect(suggestTimes([t('a')], [])).toEqual({ suggestions: [], noRoom: ['a'] });
  });

  it('is the same every time', () => {
    const args = [[t('a'), t('b', true), t('c')], [gap('09:00', '12:00')]] as const;
    expect(suggestTimes(...args)).toEqual(suggestTimes(...args));
  });

  it('uses real gaps from the free-time rules', () => {
    const gaps = freeGaps({
      date: '2026-12-23',
      zone: NY,
      relation: 'future',
      now: new Date('2026-12-20T12:00:00Z'),
      items: [
        {
          scheduled_start_at: wallTimeCandidates('2026-12-23', '08:00', NY)[0]!,
          scheduled_end_at: wallTimeCandidates('2026-12-23', '09:00', NY)[0]!,
          completed_at: null,
        },
      ],
    });
    expect(clock(suggestTimes([t('a')], gaps).suggestions[0]!.startMs)).toBe('09:00');
  });
});

describe('overlapsWith', () => {
  const rent = {
    title: 'Pay the rent',
    scheduled_start_at: wallTimeCandidates('2026-12-23', '15:00', NY)[0]!,
    scheduled_end_at: wallTimeCandidates('2026-12-23', '15:30', NY)[0]!,
  };
  it('names the task a time overlaps', () => {
    expect(overlapsWith(ms('15:15'), [rent])).toBe('Pay the rent');
    expect(overlapsWith(ms('14:45'), [rent])).toBe('Pay the rent');
  });
  it('touching is not overlapping', () => {
    expect(overlapsWith(ms('15:30'), [rent])).toBeUndefined();
    expect(overlapsWith(ms('14:30'), [rent])).toBeUndefined();
  });
  it('a task with no end holds 30 minutes', () => {
    expect(overlapsWith(ms('15:20'), [{ ...rent, scheduled_end_at: null }])).toBe('Pay the rent');
  });
});
