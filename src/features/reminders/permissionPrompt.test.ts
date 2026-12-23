import { createPermissionPrompt } from './permissionPrompt';
import { createPromptStore, type KeyValue } from './storage';

function memoryStorage(): KeyValue & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (k: string) => data.get(k) ?? null,
    setItem: async (k: string, v: string) => void data.set(k, v),
    removeItem: async (k: string) => void data.delete(k),
    getAllKeys: async () => [...data.keys()],
    multiRemove: async (keys: readonly string[]) => keys.forEach((k) => data.delete(k)),
  } as never;
}

function setup(over: { authorization?: () => Promise<string>; clear?: () => boolean } = {}) {
  const storage = memoryStorage();
  const store = createPromptStore(storage);
  const open = jest.fn();
  const prompt = createPermissionPrompt({
    accountId: 'acct1',
    store,
    authorization: over.authorization ?? (async () => 'notDetermined'),
    open,
    clear: over.clear ?? (() => true),
  });
  return { prompt, open, storage, store };
}

describe('permission prompt', () => {
  it('opens the permission screen once after a confirmed future-start save', async () => {
    const { prompt, open, storage } = setup();
    expect(await prompt.tryOpen()).toBe(false); // nothing saved yet: never at launch
    prompt.request();
    expect(await prompt.tryOpen()).toBe(true);
    expect(open).toHaveBeenCalledTimes(1);
    expect([...storage.data.values()]).toEqual(['true']); // a yes/no, nothing else
    prompt.request();
    expect(await prompt.tryOpen()).toBe(false);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('waits until the form or sheet is closed and Today or Plan is showing', async () => {
    let clear = false;
    const { prompt, open } = setup({ clear: () => clear });
    prompt.request();
    expect(await prompt.tryOpen()).toBe(false);
    expect(open).not.toHaveBeenCalled();
    clear = true;
    expect(await prompt.tryOpen()).toBe(true);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('"Not now" means it never opens by itself again, even in a new session', async () => {
    const first = setup();
    first.prompt.request();
    await first.prompt.tryOpen();
    // Same storage, a fresh controller (the app was reopened).
    const again = createPermissionPrompt({
      accountId: 'acct1',
      store: first.store,
      authorization: async () => 'notDetermined',
      open: jest.fn(),
      clear: () => true,
    });
    again.request();
    expect(await again.tryOpen()).toBe(false);
  });

  it('is remembered per account', async () => {
    const { prompt, store } = setup();
    prompt.request();
    await prompt.tryOpen();
    expect(await store.wasShown('acct1')).toBe(true);
    expect(await store.wasShown('acct2')).toBe(false);
  });

  it.each(['denied', 'authorized', 'provisional', 'ephemeral', 'unsupported'])(
    'does not open when permission is %s',
    async (authorization) => {
      const { prompt, open, storage } = setup({ authorization: async () => authorization });
      prompt.request();
      expect(await prompt.tryOpen()).toBe(false);
      expect(open).not.toHaveBeenCalled();
      expect(storage.data.size).toBe(0); // not "shown": nothing was shown
    },
  );

  it('does not open when permission cannot be read', async () => {
    const { prompt, open } = setup({
      authorization: async () => {
        throw new Error('x');
      },
    });
    prompt.request();
    expect(await prompt.tryOpen()).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });

  it('does not interrupt if the stored answer cannot be read', async () => {
    const open = jest.fn();
    const store = createPromptStore({
      ...memoryStorage(),
      getItem: async () => {
        throw new Error('disk');
      },
    } as never);
    const prompt = createPermissionPrompt({
      accountId: 'a',
      store,
      authorization: async () => 'notDetermined',
      open,
      clear: () => true,
    });
    prompt.request();
    expect(await prompt.tryOpen()).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });
});
