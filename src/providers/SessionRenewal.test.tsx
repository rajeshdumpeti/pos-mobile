import { render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppState } from 'react-native';
import { SessionRenewal } from './SessionRenewal';

const mockCapabilities = jest.fn();
jest.mock('@/features/auth/integration', () => ({
  useAuthenticationCapabilities: () => mockCapabilities(),
}));

function fakes() {
  let connectivityListener: (() => void) | undefined;
  let connectivityState = 'offline';
  let renewedListener: (() => void) | undefined;
  const session = {
    renewIfNeeded: jest.fn(async () => true),
    subscribeRenewed: jest.fn((listener: () => void) => {
      renewedListener = listener;
      return jest.fn();
    }),
  };
  const connectivity = {
    getState: () => connectivityState,
    subscribe: jest.fn((listener: () => void) => {
      connectivityListener = listener;
      return jest.fn();
    }),
  };
  mockCapabilities.mockReturnValue({ session, connectivity });
  return {
    session,
    setOnline: () => {
      connectivityState = 'online';
      connectivityListener?.();
    },
    fireRenewed: () => renewedListener?.(),
  };
}

test('renews on foreground and when the network returns, and refetches after an offline start', () => {
  let appStateListener: ((state: string) => void) | undefined;
  const remove = jest.fn();
  const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _type: string,
    listener: (state: string) => void,
  ) => {
    appStateListener = listener;
    return { remove };
  }) as never);
  const { session, setOnline, fireRenewed } = fakes();
  const client = new QueryClient();
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const view = render(
    <QueryClientProvider client={client}>
      <SessionRenewal />
    </QueryClientProvider>,
  );
  appStateListener!('background');
  expect(session.renewIfNeeded).not.toHaveBeenCalled();
  appStateListener!('active');
  expect(session.renewIfNeeded).toHaveBeenCalledTimes(1);
  setOnline();
  expect(session.renewIfNeeded).toHaveBeenCalledTimes(2);
  fireRenewed();
  expect(invalidate).toHaveBeenCalledTimes(1);
  view.unmount();
  expect(remove).toHaveBeenCalled();
  spy.mockRestore();
});

test('a failing renewal never throws into the app', () => {
  const spy = jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((() => ({ remove: jest.fn() })) as never);
  const { session, setOnline } = fakes();
  session.renewIfNeeded.mockRejectedValue(new Error('offline'));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionRenewal />
    </QueryClientProvider>,
  );
  expect(() => setOnline()).not.toThrow();
  spy.mockRestore();
});
