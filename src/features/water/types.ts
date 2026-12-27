import type { components } from '@/api/generated/schema';

export type Water = components['schemas']['WaterResponse'];
/** Which glasses are full, numbered 1 to 8. */
export type Glasses = ReadonlySet<number>;

export const GLASS_COUNT = 8;
export const GLASS_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
