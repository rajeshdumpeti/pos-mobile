import { createWaterPreferences } from './preferences';

function setup(saved: string | null = null) {
  const storage = {
    getItem: jest.fn().mockResolvedValue(saved),
    setItem: jest.fn().mockResolvedValue(undefined),
  };
  return { storage, store: createWaterPreferences(storage as never) };
}

it('starts shown and unanswered, and is not ready until it has been read', async () => {
  const { store } = setup();
  expect(store.get('a')).toEqual({ hidden: false, reminders: 'ask', ready: false });
  await store.load('a');
  expect(store.get('a')).toEqual({ hidden: false, reminders: 'ask', ready: true });
});

it('keeps each account apart and saves only the two choices', async () => {
  const { store, storage } = setup();
  await store.change('a', { reminders: 'on' });
  await store.change('a', { hidden: true });
  expect(storage.setItem).toHaveBeenLastCalledWith(
    '@pos/water/v1/a',
    '{"hidden":true,"reminders":"on"}',
  );
  expect(store.get('b').hidden).toBe(false);
});

it.each(['not json', 'null', '{"hidden":"yes","reminders":"maybe"}'])(
  'treats %s as never answered',
  async (saved) => {
    const { store } = setup(saved);
    await store.load('a');
    expect(store.get('a')).toEqual({ hidden: false, reminders: 'ask', ready: true });
  },
);

it('a choice made while loading wins', async () => {
  const { store } = setup('{"hidden":false,"reminders":"off"}');
  const loading = store.load('a');
  await store.change('a', { reminders: 'on' });
  await loading;
  expect(store.get('a').reminders).toBe('on');
});
