// Test-only fake of the on-device recognizer (modules/pos-voice). Synthetic; no audio exists.
type Listener<T> = (event: T) => void;
const handlers = {
  state: [] as Listener<{ state: string }>[],
  partial: [] as Listener<{ text: string }>[],
  final: [] as Listener<{ text: string }>[],
  end: [] as Listener<{ reason: string; code?: string }>[],
};
const subscribe =
  <T>(list: Listener<T>[]) =>
  (callback: Listener<T>) => {
    list.push(callback);
    return { remove: () => void list.splice(list.indexOf(callback), 1) };
  };

export const nativeModule = {
  getAvailability: jest.fn(async () => ({ status: 'available' })),
  requestPermissions: jest.fn(async () => ({ microphone: 'granted', speech: 'granted' })),
  installModel: jest.fn(async () => ({ status: 'installed' })),
  start: jest.fn(async () => undefined),
  stop: jest.fn(async () => undefined),
  cancel: jest.fn(async () => undefined),
  onStateChange: subscribe(handlers.state),
  onPartial: subscribe(handlers.partial),
  onFinal: subscribe(handlers.final),
  onEnd: subscribe(handlers.end),
};

/** What the recognizer would report. Tests call these to simulate speech. */
export const speech = {
  listening: () => handlers.state.slice().forEach((cb) => cb({ state: 'listening' })),
  partial: (text: string) => handlers.partial.slice().forEach((cb) => cb({ text })),
  final: (text: string) => handlers.final.slice().forEach((cb) => cb({ text })),
  end: (reason = 'stopped') => handlers.end.slice().forEach((cb) => cb({ reason })),
};

export function resetVoiceNative() {
  for (const fn of Object.values(nativeModule)) if (jest.isMockFunction(fn)) fn.mockClear();
  nativeModule.getAvailability.mockImplementation(async () => ({ status: 'available' }));
  nativeModule.requestPermissions.mockImplementation(async () => ({
    microphone: 'granted',
    speech: 'granted',
  }));
  nativeModule.start.mockImplementation(async () => undefined);
  for (const list of Object.values(handlers)) list.length = 0;
}
