import { laterChoices, type LaterTask } from './laterChoices';
import { wallTimeCandidates } from './presentation';

const NY = 'America/New_York';
const at = (date: string, clock: string, zone = NY) => wallTimeCandidates(date, clock, zone)[0]!;
const task = (from?: string, to?: string, date = '2026-12-22', zone = NY): LaterTask => ({
  scheduled_start_at: from ? at(date, from, zone) : null,
  scheduled_end_at: to ? at(date, to, zone) : null,
  timezone: zone,
});
const by = (choices: ReturnType<typeof laterChoices>) =>
  Object.fromEntries(choices.map((choice) => [choice.key, choice]));
const lens = (change?: { start: string | null; end: string | null }) =>
  change?.start && change.end ? Date.parse(change.end) - Date.parse(change.start) : undefined;

describe('Do it later choices', () => {
  const now = new Date(at('2026-12-22', '13:08')); // 1:08 PM

  it('offers an hour, this evening and tomorrow, with the resulting times', () => {
    const choices = by(laterChoices(task('13:00', '13:30'), now));
    expect(Object.keys(choices)).toEqual(['hour', 'evening', 'tomorrow']);
    // 1:08 PM + 1 hour = 2:08 PM, rounded up to 2:10 PM.
    expect(choices.hour!.change!.start).toBe('2026-12-22T14:10:00-05:00');
    expect(choices.hour!.display).toMatch(/2:10/);
    expect(choices.evening!.change!.start).toBe('2026-12-22T18:00:00-05:00');
    expect(choices.evening!.display).toMatch(/6:00/);
    expect(choices.tomorrow!.change).toEqual({
      date: '2026-12-23',
      start: '2026-12-23T13:00:00-05:00',
      end: '2026-12-23T13:30:00-05:00',
    });
  });

  it('keeps the length of a task with an end time in every choice', () => {
    const choices = laterChoices(task('13:00', '14:30'), now);
    for (const choice of choices) expect(lens(choice.change)).toBe(90 * 60000);
  });

  it('a task with no end time gets no end time', () => {
    for (const choice of laterChoices(task('13:00'), now)) {
      expect(choice.change!.start).toBeTruthy();
      expect(choice.change!.end).toBeNull();
    }
  });

  it('a task with no time: hour and evening give it a start, tomorrow leaves it without one', () => {
    const choices = by(laterChoices(task(), now));
    expect(choices.hour!.change!.end).toBeNull();
    expect(choices.tomorrow!.change).toEqual({ date: '2026-12-23', start: null, end: null });
    expect(choices.tomorrow!.display).toBe('');
  });

  it('rounds "In 1 hour" up to 5 minutes, and an exact multiple stays', () => {
    const exact = new Date(at('2026-12-22', '13:10'));
    expect(by(laterChoices(task('13:00'), exact)).hour!.change!.start).toBe(
      '2026-12-22T14:10:00-05:00',
    );
    const seconds = new Date(at('2026-12-22', '13:10').replace(':00-', ':20-'));
    expect(by(laterChoices(task('13:00'), seconds)).hour!.change!.start).toBe(
      '2026-12-22T14:15:00-05:00',
    );
  });

  it('hides "In 1 hour" when it would pass midnight', () => {
    const late = new Date(at('2026-12-22', '23:10'));
    expect(by(laterChoices(task('13:00'), late)).hour).toBeUndefined();
    const edge = new Date(at('2026-12-22', '22:56'));
    expect(by(laterChoices(task('13:00'), edge)).hour).toBeUndefined(); // 11:56 -> 11:56 PM is fine? rounds to 11:56
  });

  it('keeps "In 1 hour" at 10:55 PM (11:55 PM is still today)', () => {
    const edge = new Date(at('2026-12-22', '22:55'));
    expect(by(laterChoices(task('13:00'), edge)).hour!.change!.start).toBe(
      '2026-12-22T23:55:00-05:00',
    );
  });

  it('hides "This evening" from 5:00 PM, and shows it at 4:59 PM', () => {
    expect(
      by(laterChoices(task('13:00'), new Date(at('2026-12-22', '17:00')))).evening,
    ).toBeUndefined();
    expect(
      by(laterChoices(task('13:00'), new Date(at('2026-12-22', '16:59')))).evening,
    ).toBeDefined();
  });

  it('Tomorrow keeps the wall-clock time across a clock change', () => {
    // Nov 1 2026: fall back at 2:00 AM. Tomorrow 1:00 PM is EST, today's is EDT.
    const day = '2026-10-31';
    const zoned = task('13:00', '14:00', day);
    const choices = by(laterChoices(zoned, new Date(at(day, '09:00'))));
    expect(choices.tomorrow!.change!.start).toBe('2026-11-01T13:00:00-05:00');
    expect(choices.tomorrow!.change!.end).toBe('2026-11-01T14:00:00-05:00');
  });

  it('a time that does not exist tomorrow (spring forward 2:30 AM) opens Edit item', () => {
    const day = '2026-03-07';
    const zoned: LaterTask = {
      scheduled_start_at: at(day, '02:30'),
      scheduled_end_at: null,
      timezone: NY,
    };
    const choices = by(laterChoices(zoned, new Date(at(day, '09:00'))));
    expect(choices.tomorrow!.change).toBeUndefined();
  });

  it('a time that happens twice tomorrow (fall back 1:30 AM) opens Edit item', () => {
    const day = '2026-10-31';
    const zoned: LaterTask = {
      scheduled_start_at: at(day, '01:30'),
      scheduled_end_at: null,
      timezone: NY,
    };
    expect(by(laterChoices(zoned, new Date(at(day, '00:10')))).tomorrow!.change).toBeUndefined();
  });

  it('works in the task zone, not the device zone', () => {
    const paris = 'Europe/Paris';
    const parisNow = new Date(at('2026-12-22', '20:00', paris)); // evening already
    const choices = by(laterChoices(task('21:00', undefined, '2026-12-22', paris), parisNow));
    expect(choices.evening).toBeUndefined();
    expect(choices.tomorrow!.change!.start).toBe('2026-12-23T21:00:00+01:00');
  });
});
