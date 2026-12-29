import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import {
  createLocalReminderAdapter,
  readPending,
  toNativeTrigger,
  type LocalNative,
} from './localAdapter';
import {
  clearForegroundHandler,
  foregroundBannerHandler,
  installForegroundBannerHandler,
  setForegroundRule,
} from './foregroundHandler';

const instant = '2026-06-02T09:00:00.000Z';
const data = {
  v: 1,
  typeId: 't',
  entityId: 'e',
  instant,
  target: { screen: 'plan_today' },
} as const;

function fakeNative() {
  const native = {
    schedule: jest.fn().mockResolvedValue('x'),
    cancel: jest.fn().mockResolvedValue(undefined),
    getAll: jest.fn().mockResolvedValue([]),
  } satisfies LocalNative;
  return native;
}

describe('local reminder adapter', () => {
  it('uses an exact date trigger for "at"', () => {
    const t = toNativeTrigger({ kind: 'at', instant });
    expect(t).toEqual({ type: 'date', date: new Date(instant) });
  });

  it('uses a daily trigger with hour and minute for "daily"', () => {
    expect(toNativeTrigger({ kind: 'daily', hour: 8, minute: 5 })).toEqual({
      type: 'daily',
      hour: 8,
      minute: 5,
    });
  });

  it('puts the text only in the visible content and no text in data', async () => {
    const native = fakeNative();
    const adapter = createLocalReminderAdapter(async () => native);
    const r = await adapter.schedule('pos.v1:a:t:e', {
      title: 'TITLE',
      body: 'BODY',
      trigger: { kind: 'at', instant },
      data,
    });
    expect(r).toEqual({ ok: true });
    const call = native.schedule.mock.calls[0][0];
    expect(call.identifier).toBe('pos.v1:a:t:e');
    expect(call.content).toMatchObject({ title: 'TITLE', body: 'BODY', sound: 'default' });
    expect(JSON.stringify(call.content.data)).not.toMatch(/TITLE|BODY/);
    expect(Object.keys(call.content.data).sort()).toEqual([
      'entityId',
      'instant',
      'target',
      'typeId',
      'v',
    ]);
  });

  it('never throws: failures become { ok: false }', async () => {
    const adapter = createLocalReminderAdapter(async () => {
      throw new Error('module missing');
    });
    expect(
      await adapter.schedule('pos.v1:a:t:e', {
        title: '',
        body: '',
        trigger: { kind: 'at', instant },
        data,
      }),
    ).toEqual({ ok: false });
    expect(await adapter.cancel('pos.v1:a:t:e')).toEqual({ ok: false });
    expect(await adapter.listPending()).toEqual({ ok: false });
  });

  it('refuses to cancel an ID that is not ours', async () => {
    const native = fakeNative();
    const adapter = createLocalReminderAdapter(async () => native);
    expect(await adapter.cancel('other-app:1')).toEqual({ ok: false });
    expect(native.cancel).not.toHaveBeenCalled();
  });

  it('lists only our reminders and reads the instant from their data', async () => {
    const native = fakeNative();
    native.getAll.mockResolvedValue([
      { identifier: 'pos.v1:a:t:e', content: { data } },
      { identifier: 'pos.v1:a:t:d', content: { data: { ...data, entityId: 'd', instant: null } } },
      { identifier: 'foreign', content: { data } },
      { identifier: 'pos.v1:a:t:junk', content: { data: { nope: true } } },
    ]);
    const r = await createLocalReminderAdapter(async () => native).listPending();
    expect(r).toEqual({
      ok: true,
      items: [
        { id: 'pos.v1:a:t:e', kind: 'at', instant, typeId: 't', entityId: 'e' },
        { id: 'pos.v1:a:t:d', kind: 'daily', instant: null, typeId: 't', entityId: 'd' },
      ],
    });
    expect(readPending('pos.v1:a:t:e', { ...data, v: 2 })).toBeNull();
    // A screen this cannot read back is a message that POS can never take back.
    for (const screen of ['program', 'today', 'focus', 'training'])
      expect(readPending('pos.v1:a:t:e', { ...data, target: { screen } })).not.toBeNull();
    expect(readPending('pos.v1:a:t:e', { ...data, target: { screen: 'other' } })).toBeNull();
  });
});

describe('foreground handler', () => {
  it('shows a banner with no sound and clears with null', async () => {
    const set = jest.fn();
    expect(
      await installForegroundBannerHandler('t', async () => ({ setNotificationHandler: set })),
    ).toBe(true);
    const handler = set.mock.calls[0][0];
    expect(await handler.handleNotification()).toEqual({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    });
    expect(await clearForegroundHandler('t', async () => ({ setNotificationHandler: set }))).toBe(
      true,
    );
    expect(set).toHaveBeenLastCalledWith(null);
  });

  it('lets one kind be heard, and shows no banner where its page is open', async () => {
    const firing = (typeId: string) => ({ request: { content: { data: { typeId } } } });
    setForegroundRule('focus.timer', () => ({ banner: false, sound: true }));
    expect(await foregroundBannerHandler.handleNotification(firing('focus.timer'))).toMatchObject({
      shouldShowBanner: false,
      shouldPlaySound: true,
    });
    expect(await foregroundBannerHandler.handleNotification(firing('water.nudge'))).toMatchObject({
      shouldShowBanner: true,
      shouldPlaySound: false,
    });
    setForegroundRule('focus.timer', undefined);
    expect(await foregroundBannerHandler.handleNotification(firing('focus.timer'))).toMatchObject({
      shouldShowBanner: true,
      shouldPlaySound: false,
    });
  });

  it('fails safely', async () => {
    expect(
      await installForegroundBannerHandler('t', async () => {
        throw new Error('x');
      }),
    ).toBe(false);
  });
});

describe('boundary', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
    );
  const sources = (dir: string) =>
    walk(dir).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
  const root = join(__dirname, '..', '..');
  const reminderFiles = [
    ...sources(join(root, 'services', 'reminders')),
    ...sources(join(root, 'lib', 'reminders')),
    ...sources(join(root, 'features', 'reminders-debug')),
    ...sources(join(root, 'features', 'reminders')),
  ];

  it('never imports the expo-notifications package root', () => {
    for (const file of reminderFiles) {
      const text = readFileSync(file, 'utf8');
      expect(text).not.toMatch(/['"]expo-notifications['"]/);
    }
  });

  it('never uses a push-token API', () => {
    for (const file of reminderFiles) {
      const text = readFileSync(file, 'utf8');
      expect(text).not.toMatch(/PushToken|getExpoPushToken|getDevicePushToken|registerForPush/i);
    }
  });

  it('only the adapter files import expo-notifications at all', () => {
    const importing = reminderFiles.filter((f) =>
      /(from|import\()\s*['"]expo-notifications/.test(readFileSync(f, 'utf8')),
    );
    expect(importing.map((f) => f.split('/').pop()).sort()).toEqual([
      'foregroundHandler.ts',
      'localAdapter.ts',
      'responses.ts',
    ]);
  });

  it('keeps the pure library free of React Native, features and services', () => {
    for (const file of sources(join(root, 'lib', 'reminders'))) {
      const text = readFileSync(file, 'utf8');
      expect(text).not.toMatch(/from ['"](react-native|react|expo[^'"]*|@\/features|@\/services)/);
    }
  });
});
