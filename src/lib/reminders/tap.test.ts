import { parseReminderTap } from './tap';

const ITEM = '0b5c8c0e-6a3b-4c7e-9c53-1f1b4f1f2a10';
const id = (account = 'acct1') => `pos.v1:${account}:plan.item_starting_soon:${ITEM}`;
const data = (target: unknown, v: unknown = 1) => ({
  v,
  typeId: 't',
  entityId: 'e',
  instant: null,
  target,
});

describe('parseReminderTap', () => {
  it('accepts a plan item for the current account', () => {
    expect(
      parseReminderTap(
        { identifier: id(), data: data({ screen: 'plan_item', itemId: ITEM }) },
        'acct1',
      ),
    ).toEqual({
      screen: 'plan_item',
      itemId: ITEM,
    });
  });
  it.each(['program', 'focus', 'training', 'today'] as const)('accepts %s', (screen) => {
    expect(
      parseReminderTap({ identifier: id(), data: data({ screen, extra: 'x' }) }, 'acct1'),
    ).toEqual({ screen });
  });
  it('accepts plan_today', () => {
    expect(
      parseReminderTap(
        { identifier: id(), data: data({ screen: 'plan_today', extra: 'x' }) },
        'acct1',
      ),
    ).toEqual({
      screen: 'plan_today',
    });
  });
  it('ignores another account, including a prefix lookalike', () => {
    const d = data({ screen: 'plan_today' });
    expect(parseReminderTap({ identifier: id('acct2'), data: d }, 'acct1')).toBeNull();
    expect(parseReminderTap({ identifier: id('acct10'), data: d }, 'acct1')).toBeNull();
  });
  it('ignores foreign notifications, unknown versions and unknown targets', () => {
    expect(
      parseReminderTap({ identifier: 'other:1', data: data({ screen: 'plan_today' }) }, 'acct1'),
    ).toBeNull();
    expect(
      parseReminderTap({ identifier: id(), data: data({ screen: 'plan_today' }, 2) }, 'acct1'),
    ).toBeNull();
    expect(
      parseReminderTap({ identifier: id(), data: data({ screen: 'settings' }) }, 'acct1'),
    ).toBeNull();
    expect(
      parseReminderTap(
        { identifier: id(), data: data({ screen: 'https://evil.example' }) },
        'acct1',
      ),
    ).toBeNull();
  });
  it('ignores bad item IDs and missing or odd data', () => {
    expect(
      parseReminderTap(
        { identifier: id(), data: data({ screen: 'plan_item', itemId: '../x' }) },
        'acct1',
      ),
    ).toBeNull();
    expect(
      parseReminderTap({ identifier: id(), data: data({ screen: 'plan_item' }) }, 'acct1'),
    ).toBeNull();
    for (const bad of [null, undefined, 'x', 3, {}, { v: 1 }, { v: 1, target: 'x' }]) {
      expect(parseReminderTap({ identifier: id(), data: bad }, 'acct1')).toBeNull();
    }
    expect(
      parseReminderTap({ identifier: 5, data: data({ screen: 'plan_today' }) }, 'acct1'),
    ).toBeNull();
  });
});
