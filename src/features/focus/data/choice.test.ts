import { Vibration } from 'react-native';
import { buzz, hush } from './buzz';
import { createFocusChoice } from './choice';

const phone = (saved?: string) => ({
  getItem: jest.fn(async () => saved ?? null),
  setItem: jest.fn(async (_key: string, _value: string) => undefined),
});

test('sound, vibration and the last minutes are kept for each account', async () => {
  const storage = phone();
  const choice = createFocusChoice(storage);
  await choice.load('a');
  expect(choice.get('a')).toEqual({ sound: true, vibration: true, minutes: 25, ready: true });
  await choice.change('a', { sound: false });
  await choice.change('a', { minutes: 52 });
  expect(storage.setItem).toHaveBeenLastCalledWith(
    '@pos/focus/choice/v1/a',
    JSON.stringify({ sound: false, vibration: true, minutes: 52 }),
  );
  expect(choice.get('b').ready).toBe(false);
});

test.each(['{', JSON.stringify({ minutes: 900, sound: 'no' }), JSON.stringify({ minutes: 0 })])(
  'a strange note falls back: %s',
  async (saved) => {
    const choice = createFocusChoice(phone(saved));
    await choice.load('a');
    expect(choice.get('a')).toEqual({ sound: true, vibration: true, minutes: 25, ready: true });
  },
);

test('the vibration can be turned off, and a phone without one is fine', () => {
  const shake = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
  buzz(false);
  expect(shake).not.toHaveBeenCalled();
  buzz(true);
  expect(shake).toHaveBeenCalledTimes(1);
  shake.mockImplementation(() => {
    throw new Error('none');
  });
  expect(() => buzz(true)).not.toThrow();
  expect(() => hush()).not.toThrow();
  shake.mockRestore();
});
