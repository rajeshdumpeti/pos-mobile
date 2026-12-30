import { ApiError } from '@/api';
import { onScale } from '../components/Slide';
import { onboardingFailure } from '../data/failure';
import { sendLatest } from '../data/useOnboarding';
import type { OnboardingResource } from '../types';
import {
  ageFrom,
  birthYearFor,
  bodyLine,
  heightFrom,
  heightLabel,
  heightScale,
  heightTo,
  hoursLine,
  isAsleep,
  sleepOnSlider,
  unitSystemFor,
  weightFrom,
  weightScale,
  weightTo,
} from './about';
import { flowFor, lifePartsFor, openStep, partsOf, tourFor, type Features } from './steps';

const all: Features = {
  voice: true,
  workout: true,
  water: true,
  focus: true,
  food: true,
  review: true,
  reminders: true,
};
const none: Features = {
  voice: false,
  workout: false,
  water: false,
  focus: false,
  food: false,
  review: false,
  reminders: false,
};

describe('pages', () => {
  test('only what the build has is shown', () => {
    expect(flowFor(all)).toHaveLength(12);
    expect(flowFor(none)).toEqual(['welcome', 'today', 'plan', 'body', 'goal', 'hours', 'ready']);
    expect(partsOf(none)).toEqual(['day']);
    expect(partsOf(all)).toEqual(['day', 'workout', 'food', 'water', 'focus']);
  });
  test('what was picked comes first', () => {
    expect(tourFor(all, ['focus'])).toEqual(['life', 'today', 'plan', 'voice', 'review']);
    expect(tourFor(all, ['day', 'focus'])[0]).toBe('today');
    expect(lifePartsFor(all, ['focus'])).toEqual(['focus', 'workout', 'food', 'water']);
  });
  test('the food goals come only for people who picked Food, after weight and goal', () => {
    expect(flowFor(all, ['day'])).not.toContain('food');
    expect(flowFor(none, ['food'])).not.toContain('food');
    const flow = flowFor(all, ['food']);
    expect(flow.slice(flow.indexOf('goal'))).toEqual([
      'goal',
      'food',
      'hours',
      'reminders',
      'ready',
    ]);
  });
  test('it opens the first page that is not finished, also when a new page is added later', () => {
    const flow = flowFor(all);
    expect(openStep(flow, [])).toBe('welcome');
    expect(openStep(flow, ['welcome', 'use', 'today'])).toBe('plan');
    expect(openStep(flow, flow)).toBe('ready');
    expect(openStep(flow, [...flow.filter((step) => step !== 'goal'), 'old_page'])).toBe('goal');
  });
});

describe('numbers', () => {
  test('every value on both sliders comes back as it was picked', () => {
    for (const unit of ['metric', 'imperial'] as const) {
      for (let value = heightScale[unit].min; value <= heightScale[unit].max; value += 1)
        expect(heightFrom(heightTo(value, unit), unit)).toBe(value);
      for (let value = weightScale[unit].min; value <= weightScale[unit].max; value += 1)
        expect(weightFrom(weightTo(value, unit), unit)).toBe(value);
    }
  });
  test('they fit the limits of the server', () => {
    for (const unit of ['metric', 'imperial'] as const) {
      expect(heightTo(heightScale[unit].min, unit)).toBeGreaterThanOrEqual(1000);
      expect(heightTo(heightScale[unit].max, unit)).toBeLessThanOrEqual(2500);
      expect(weightTo(weightScale[unit].min, unit)).toBeGreaterThanOrEqual(25_000);
      expect(weightTo(weightScale[unit].max, unit)).toBeLessThanOrEqual(350_000);
    }
  });
  test('words', () => {
    const now = new Date(2026, 11, 29);
    expect(heightLabel(67, 'imperial')).toBe('5 ft 7 in');
    expect(ageFrom(birthYearFor(30, now), now)).toBe(30);
    expect(bodyLine({ height_mm: 1702, birth_year: 1996 }, 'imperial', now)).toBe(
      '5 ft 7 in, 30 years',
    );
    expect(bodyLine({}, 'metric', now)).toBe('');
    expect(hoursLine({ wake_minute: 420 })).toBe('');
    expect(unitSystemFor('en-US')).toBe('imperial');
    expect(unitSystemFor('en-IN')).toBe('metric');
  });
  test('a slider stays on whole steps inside its ends', () => {
    const scale = { min: 0, max: 1410, step: 30, start: 420 };
    expect(onScale(431, scale)).toBe(420);
    expect(onScale(-50, scale)).toBe(0);
    expect(onScale(9999, scale)).toBe(1410);
  });
  test('sleep works over midnight and for people who work at night', () => {
    expect([0, 1380, 419].every((minute) => isAsleep(minute, 420, 1380))).toBe(true);
    expect([420, 720, 1379].some((minute) => isAsleep(minute, 420, 1380))).toBe(false);
    expect(isAsleep(660, 960, 480)).toBe(true);
    expect(isAsleep(1000, 960, 480)).toBe(false);
    expect(isAsleep(100, 420, 420)).toBe(false);
    expect([sleepOnSlider(30), sleepOnSlider(1380)]).toEqual([1470, 1380]);
  });
});

describe('saving', () => {
  const conflict = new ApiError('http', 'Changed', { status: 409 });
  const read = async () => ({ version: 7 }) as OnboardingResource;
  test('another phone was faster: the same change goes on top of it, once', async () => {
    const send = jest.fn().mockRejectedValueOnce(conflict).mockResolvedValueOnce('saved');
    await expect(sendLatest(3, send, read)).resolves.toBe('saved');
    expect(send.mock.calls).toEqual([[3], [7]]);
    const always = jest.fn().mockRejectedValue(conflict);
    await expect(sendLatest(3, always, read)).rejects.toBe(conflict);
    expect(always).toHaveBeenCalledTimes(2);
  });
  test('any other failure is not tried again by itself', async () => {
    const lost = new ApiError('network', 'Lost');
    const send = jest.fn().mockRejectedValue(lost);
    await expect(sendLatest(3, send, read)).rejects.toBe(lost);
    expect(send).toHaveBeenCalledTimes(1);
  });
  test('every problem has its own plain words', () => {
    const words = [
      new ApiError('network', 'x'),
      new ApiError('http', 'x', { status: 429, retryAfterSeconds: 20 }),
      new ApiError('http', 'x', { status: 403 }),
      new ApiError('http', 'x', { status: 503 }),
      new Error('x'),
    ].map(onboardingFailure);
    expect(words.map(({ kind }) => kind)).toEqual([
      'offline',
      'limited',
      'forbidden',
      'server',
      'other',
    ]);
    expect(words[1]!.message).toContain('20 seconds');
    expect(new Set(words.map(({ message }) => message)).size).toBe(5);
  });
});
