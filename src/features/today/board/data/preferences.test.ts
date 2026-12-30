import { createTodayPreferences } from './preferences';

const setup = (saved?: string) => {
  const storage = {
    getItem: jest.fn().mockResolvedValue(saved ?? null),
    setItem: jest.fn().mockResolvedValue(undefined),
  };
  return { storage, store: createTodayPreferences(storage) };
};
test('shows everything until told otherwise, also after unreadable storage', async () => {
  for (const saved of [undefined, 'not json', '{"hideSun":"yes"}']) {
    const { store } = setup(saved);
    await store.load('a');
    expect(store.get('a')).toEqual({
      hideSun: false,
      hideTraining: false,
      hideFood: false,
      ready: true,
    });
  }
});
test('keeps yes/no choices per account and nothing else', async () => {
  const { store, storage } = setup('{"hideTraining":true}');
  await store.load('a');
  await store.change('a', { hideSun: true });
  expect(storage.setItem).toHaveBeenCalledWith(
    '@pos/today/v1/a',
    '{"hideSun":true,"hideTraining":true,"hideFood":false}',
  );
  expect(store.get('b').hideSun).toBe(false);
});
test('a choice made while loading wins, and a full phone does not undo it', async () => {
  const { store, storage } = setup('{"hideSun":false}');
  storage.setItem.mockRejectedValue(new Error('full'));
  const loading = store.load('a');
  await store.change('a', { hideSun: true });
  await loading;
  expect(store.get('a').hideSun).toBe(true);
});
