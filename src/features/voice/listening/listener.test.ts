import { fakeNative } from '../testSupport';
import { createListener } from './listener';

const settle = () => jest.advanceTimersByTimeAsync(1);
function make(permissions?: { microphone: string; speech: string }, seen = true) {
  const { native, emit, handlers } = fakeNative(permissions);
  const onHeard = jest.fn();
  let agreed = seen;
  const listener = createListener({
    native,
    consentSeen: () => agreed,
    markConsentSeen: () => (agreed = true),
    now: () => 5,
  });
  return { native, emit, handlers, onHeard, listener };
}
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('hears once, shows the words live, and keeps nothing afterwards', async () => {
  const { native, emit, handlers, onHeard, listener } = make();
  listener.start({ onHeard, hints: ['Bench press'] });
  await settle();
  expect(native.start).toHaveBeenCalledWith({
    locale: 'en-US',
    maxDurationMs: 30_000,
    silenceTimeoutMs: 30_000,
    contextualStrings: ['Bench press'],
  });
  emit.listening();
  emit.partial('gym at');
  expect(listener.getState()).toEqual({ phase: 'listening', words: 'gym at', started: 5 });
  listener.stop();
  expect(native.stop).toHaveBeenCalledTimes(1);
  emit.end('stopped');
  // The last words arrive a moment later.
  emit.final('gym at 6');
  await settle();
  expect(onHeard.mock.calls).toEqual([['gym at 6']]);
  expect(listener.getState()).toEqual({ phase: 'idle', words: '', started: null });
  expect(handlers.partial).toHaveLength(0);
  expect(native.cancel).not.toHaveBeenCalled();
});

test('without a last answer the live words count', async () => {
  const { emit, onHeard, listener } = make();
  listener.start({ onHeard });
  await settle();
  emit.listening();
  emit.partial('legs today');
  emit.end('max_duration');
  await jest.advanceTimersByTimeAsync(700);
  expect(onHeard).toHaveBeenCalledWith('legs today');
});

test('explains once, and asks for the microphone only after that', async () => {
  const { native, listener, onHeard } = make(undefined, false);
  listener.start({ onHeard });
  await settle();
  expect(listener.getState().phase).toBe('consent');
  expect(native.requestPermissions).not.toHaveBeenCalled();
  listener.agree();
  await settle();
  expect(native.start).toHaveBeenCalledTimes(1);
  listener.cancel();
  listener.start({ onHeard });
  await settle();
  expect(listener.getState().phase).toBe('starting');
});

test('no access and a broken start are said, and nothing is heard', async () => {
  const denied = make({ microphone: 'denied', speech: 'granted' });
  denied.listener.start({ onHeard: denied.onHeard });
  await settle();
  expect(denied.listener.getState().phase).toBe('denied');
  expect(denied.native.start).not.toHaveBeenCalled();
  const broken = make();
  broken.native.start.mockRejectedValue(new Error('x'));
  broken.listener.start({ onHeard: broken.onHeard });
  await settle();
  expect(broken.listener.getState().phase).toBe('failed');
  const call = make();
  call.listener.start({ onHeard: call.onHeard });
  await settle();
  call.emit.listening();
  call.emit.end('interrupted');
  await settle();
  expect(call.listener.getState().phase).toBe('failed');
  expect(call.onHeard).not.toHaveBeenCalled();
});

test('closing stops the microphone, and a late answer changes nothing', async () => {
  const { native, emit, handlers, onHeard, listener } = make();
  listener.start({ onHeard });
  await settle();
  emit.listening();
  const late = [...handlers.end];
  listener.cancel();
  expect(native.cancel).toHaveBeenCalledTimes(1);
  late.forEach((one) => one({ reason: 'stopped' }));
  await jest.advanceTimersByTimeAsync(1_000);
  expect(onHeard).not.toHaveBeenCalled();
  expect(listener.getState().phase).toBe('idle');
});
