import { createSignedInBefore } from './signedInBefore';

function storage(start?: string) {
  const kept = new Map(start ? [['@pos/signed-in-before/v1', start]] : []);
  return {
    kept,
    getItem: jest.fn(async (key: string) => kept.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => void kept.set(key, value)),
    removeItem: jest.fn(async (key: string) => void kept.delete(key)),
  };
}

test('remembers yes or no, nothing else, and forgets it again', async () => {
  const phone = storage();
  const before = createSignedInBefore(phone);
  const heard = jest.fn();
  before.subscribe(heard);
  await before.load();
  expect(before.get()).toBe(false);
  await before.remember();
  await before.remember();
  expect(phone.setItem).toHaveBeenCalledTimes(1);
  expect([...phone.kept.values()]).toEqual(['1']);
  const again = createSignedInBefore(phone);
  await again.load();
  expect(again.get()).toBe(true);
  await before.forget();
  expect(phone.kept.size).toBe(0);
  expect(heard).toHaveBeenCalledTimes(2);
});

test('a phone that can’t read or write still signs in', async () => {
  const broken = async () => {
    throw new Error('full');
  };
  const before = createSignedInBefore({ getItem: broken, setItem: broken, removeItem: broken });
  await before.load();
  expect(before.get()).toBe(false);
  await before.remember();
  await before.forget();
});
