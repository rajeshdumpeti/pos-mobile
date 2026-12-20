import { renderHook } from '@testing-library/react-native';

import { useDaylightFonts } from './fonts';
import { daylightFontFamilies, daylightType } from './tokens';

let mockResult: [boolean, Error | null] = [false, null];
const mockUseFonts = jest.fn((_map: Record<string, unknown>) => mockResult);
jest.mock('expo-font', () => ({ useFonts: (map: Record<string, unknown>) => mockUseFonts(map) }));

test('registers every font family the type tokens use', () => {
  renderHook(() => useDaylightFonts());
  const registered = Object.keys(mockUseFonts.mock.calls[0]![0]);
  for (const family of Object.values(daylightFontFamilies)) expect(registered).toContain(family);
  for (const style of Object.values(daylightType)) expect(registered).toContain(style.fontFamily);
  expect(registered.every((name) => /^(Manrope|Inter)_/.test(name))).toBe(true);
});

test('is ready once loaded, and also when loading failed so the screen is never blocked', () => {
  mockResult = [false, null];
  expect(renderHook(() => useDaylightFonts()).result.current).toBe(false);
  mockResult = [true, null];
  expect(renderHook(() => useDaylightFonts()).result.current).toBe(true);
  mockResult = [false, new Error('font failed')];
  expect(renderHook(() => useDaylightFonts()).result.current).toBe(true);
});
