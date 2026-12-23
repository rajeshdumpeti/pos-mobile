import { evaluatePosTiming } from './policy';

const at = (localHour: number, localMinute: number, sentToday = 0) =>
  evaluatePosTiming({ localHour, localMinute, sentToday });

describe('POS timing policy', () => {
  it('allows 21:59 and blocks 22:00', () => {
    expect(at(21, 59)).toEqual({ allowed: true });
    expect(at(22, 0)).toEqual({ allowed: false, reason: 'quiet_hours' });
  });
  it('blocks 06:59 and allows 07:00', () => {
    expect(at(6, 59)).toEqual({ allowed: false, reason: 'quiet_hours' });
    expect(at(7, 0)).toEqual({ allowed: true });
  });
  it('blocks midnight', () => {
    expect(at(0, 0).allowed).toBe(false);
  });
  it('allows the third reminder of the day and drops the fourth', () => {
    expect(at(12, 0, 2)).toEqual({ allowed: true });
    expect(at(12, 0, 3)).toEqual({ allowed: false, reason: 'daily_cap' });
  });
});
