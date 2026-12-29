import {
  MOST_DAY_RAYS,
  arcDots,
  focusRounds,
  hops,
  pointAt,
  ringPieces,
  waterShape,
  weekRays,
} from './shapes';

const day = (tasks: number, workouts = 0) => ({ tasks, workouts });

it('puts 0 degrees on top and goes clockwise', () => {
  expect(pointAt(50, 40, 0)).toEqual({ x: 50, y: 10 });
  expect(pointAt(50, 40, 90)).toEqual({ x: 90, y: 50 });
});

describe('the sun', () => {
  it('has one ray for each finished thing and a short one for an empty day', () => {
    const rays = weekRays([day(3, 1), day(0), day(2), day(0), day(0), day(0), day(1)]);
    expect(rays.map((ray) => ray.kind)).toEqual([
      ...['task', 'task', 'task', 'training'],
      'none',
      ...['task', 'task'],
      ...['none', 'none', 'none'],
      'task',
    ]);
    expect(rays.filter((ray) => ray.tip)).toHaveLength(1);
  });
  it('keeps a very full day inside its own part', () => {
    const rays = weekRays([day(40, 3), ...Array.from({ length: 6 }, () => day(0))]);
    expect(rays.filter((ray) => ray.kind !== 'none')).toHaveLength(MOST_DAY_RAYS);
  });
});

it('rings show what was planned and what was done', () => {
  const full = (done: number, goal: number) => ringPieces(done, goal).map((piece) => piece.full);
  expect(full(2, 3)).toEqual([true, true, false]);
  expect(full(0, 0)).toEqual([false]);
  expect(full(4, 3)).toEqual([true, true, true, true]);
  expect(ringPieces(30, 40)).toHaveLength(12);
});

it('a round of focus is one hour, and longer when there is a lot', () => {
  const rounds = (minutes: number) => {
    const found = focusRounds(minutes * 60);
    return [found.hours, found.rounds.length, found.rounds.filter((one) => one.arc).length];
  };
  expect(rounds(0)).toEqual([1, 1, 0]);
  expect(rounds(130)).toEqual([1, 3, 3]);
  expect(rounds(180)).toEqual([1, 3, 3]);
  expect(rounds(181)).toEqual([2, 2, 2]);
  expect(rounds(20 * 60)).toEqual([8, 3, 3]);
});

it('water stays in the glass', () => {
  expect(waterShape(2)).toBe(waterShape(1));
  expect(waterShape(-1)).toBe(waterShape(0));
});

it('dots of the same hour stand on each other, also on a very full day', () => {
  const dots = arcDots([540, 545, 550, 555, 1080], (minute) => minute < 720);
  expect(dots.map((dot) => dot.early)).toEqual([true, true, true, true, false]);
  expect(dots.every((dot) => dot.y > 0 && dot.x > 0 && dot.x < 220)).toBe(true);
  expect(dots[0]!.y).toBeGreaterThan(dots[1]!.y);
  // Midnight and late evening stay on the arc.
  expect(arcDots([5, 1439], () => false).every((dot) => dot.y < 112)).toBe(true);
});

describe('the way of a task', () => {
  const name = (date: string) => date.slice(8);
  it('jumps through the days of the week', () => {
    const { stops, hops: jumps } = hops(
      ['2027-01-18', '2027-01-20', '2027-01-23'],
      '2027-01-18',
      name,
    );
    expect(stops.map((stop) => stop.kind)).toEqual([
      'way',
      'empty',
      'way',
      'empty',
      'empty',
      'end',
      'empty',
    ]);
    expect(jumps).toHaveLength(2);
  });
  it('has a place before and after the week', () => {
    const { stops, hops: jumps } = hops(
      ['2027-01-16', '2027-01-19', '2027-01-26', '2027-01-28'],
      '2027-01-18',
      name,
    );
    expect([stops[0]!.label, stops.at(-1)!.label, stops.length]).toEqual(['Before', 'Later', 9]);
    expect(stops.at(-1)!.kind).toBe('end');
    // Both last days are “Later”, so that is one place in the picture.
    expect(jumps).toHaveLength(2);
  });
});
