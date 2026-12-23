import { createTapSource, toTap, type EmitterModule } from './responses';
import {
  clearForegroundHandler,
  foregroundHandlerOwners,
  installForegroundBannerHandler,
} from './foregroundHandler';

const DEFAULT = 'expo.modules.notifications.actions.DEFAULT';
const raw = (over: object = {}) => ({
  actionIdentifier: DEFAULT,
  notification: { date: 123, request: { identifier: 'pos.v1:a:t:e', content: { data: { v: 1 } } } },
  ...over,
});

describe('tap source', () => {
  it('reads identifier and data from a default tap', () => {
    expect(toTap(raw(), DEFAULT)).toEqual({
      identifier: 'pos.v1:a:t:e',
      data: { v: 1 },
      key: 'pos.v1:a:t:e@123',
    });
  });
  it('ignores non-default actions and malformed responses', () => {
    expect(toTap(raw({ actionIdentifier: 'dismiss' }), DEFAULT)).toBeNull();
    expect(toTap(null, DEFAULT)).toBeNull();
    expect(toTap({}, DEFAULT)).toBeNull();
  });
  it('gets the launching tap, listens, and clears; never throws', async () => {
    const remove = jest.fn();
    let cb: ((r: unknown) => void) | undefined;
    const mod = {
      DEFAULT_ACTION_IDENTIFIER: DEFAULT,
      getLastNotificationResponseAsync: jest.fn().mockResolvedValue(raw()),
      clearLastNotificationResponseAsync: jest.fn().mockResolvedValue(undefined),
      addNotificationResponseReceivedListener: jest.fn((l) => {
        cb = l;
        return { remove };
      }),
    } as unknown as EmitterModule;
    const source = createTapSource(async () => mod);
    expect((await source.initial())?.identifier).toBe('pos.v1:a:t:e');
    const seen = jest.fn();
    const off = await source.subscribe(seen);
    cb?.(raw());
    expect(seen).toHaveBeenCalledTimes(1);
    off();
    expect(remove).toHaveBeenCalled();
    await source.clear();
    expect(mod.clearLastNotificationResponseAsync).toHaveBeenCalled();

    const broken = createTapSource(async () => {
      throw new Error('module missing');
    });
    expect(await broken.initial()).toBeNull();
    expect(typeof (await broken.subscribe(jest.fn()))).toBe('function');
    await expect(broken.clear()).resolves.toBeUndefined();
  });
});

describe('foreground handler owners', () => {
  it("one owner leaving does not turn the app's banner off", async () => {
    const set = jest.fn();
    const load = async () => ({ setNotificationHandler: set });
    await installForegroundBannerHandler('app', load);
    await installForegroundBannerHandler('debug', load);
    await clearForegroundHandler('debug', load); // the developer screen closes
    expect(set).not.toHaveBeenLastCalledWith(null);
    expect(foregroundHandlerOwners()).toEqual(['app']);
    await clearForegroundHandler('app', load);
    expect(set).toHaveBeenLastCalledWith(null);
    expect(foregroundHandlerOwners()).toEqual([]);
  });
});
