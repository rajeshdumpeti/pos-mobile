// J13 — Continue with Google: known person, new person, and an email that has a password already.
import './support/mocks';
import { ACCOUNT_ID, SESSION_ID } from './support/fakeApi';
import {
  fireEvent,
  screen,
  setupJourney,
  startApp,
  waitFor,
  type Journey,
} from './support/harness';

const mockGoogle = {
  configure: jest.fn(),
  signIn: jest.fn(),
  signOut: jest.fn(async () => null),
  revokeAccess: jest.fn(async () => null),
};
jest.mock('@react-native-google-signin/google-signin', () => ({ GoogleSignin: mockGoogle }));

const PATH = '/api/v1/auth/google/sessions';
let journey: Journey;
let answers: { status: number; body: object }[];
const no = (code: string, status = 409) => ({
  status,
  body: { code, message: 'x', request_id: 'req_1' },
});
const yes = () => ({
  status: 200,
  body: {
    access_token: 'google-access-token-0123456789',
    refresh_token: 'google-refresh-token-0123456789',
    token_type: 'Bearer',
    access_expires_at: new Date(Date.now() + 600_000).toISOString(),
    refresh_expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    account_id: ACCOUNT_ID,
    session_id: SESSION_ID,
    onboarding_required: false,
  },
});
const bodies: Record<string, unknown>[] = [];

beforeEach(async () => {
  process.env.EXPO_PUBLIC_GOOGLE_SIGN_IN_ENABLED = 'true';
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = '1-a.apps.googleusercontent.com';
  process.env.EXPO_PUBLIC_GOOGLE_SERVER_CLIENT_ID = '1-b.apps.googleusercontent.com';
  mockGoogle.signIn.mockResolvedValue({
    type: 'success',
    data: { idToken: 'google-proof', user: { email: 'noah@example.com', name: 'Noah Park' } },
  });
  journey = await setupJourney({ signedIn: false });
  bodies.length = 0;
  const real = journey.fetch;
  journey.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!String(input instanceof Request ? input.url : input).endsWith(PATH))
      return real(input as never, init as never);
    bodies.push(JSON.parse(String(init?.body)));
    const { status, body } = answers.shift()!;
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof journey.fetch;
});
afterEach(() => {
  journey.restore();
  for (const name of ['SIGN_IN_ENABLED', 'IOS_CLIENT_ID', 'SERVER_CLIENT_ID'])
    delete process.env[`EXPO_PUBLIC_GOOGLE_${name}`];
});
const google = async () =>
  fireEvent.press(await screen.findByRole('button', { name: 'Continue with Google' }));
const today = () => screen.findByRole('button', { name: 'Open Profile' }, { timeout: 8000 });

test('J13: somebody who used Google before is in with one tap', async () => {
  answers = [yes()];
  startApp();
  await google();
  expect(await today()).toBeTruthy();
  expect(bodies).toEqual([{ id_token: 'google-proof', create_account: false }]);
  await waitFor(() => expect(mockGoogle.signOut).toHaveBeenCalled());
});

test('J13b: a new person sees who joins and creates the account', async () => {
  answers = [no('google_sign_up_required'), yes()];
  startApp();
  await google();
  expect(await screen.findByRole('header', { name: 'Almost there' })).toBeTruthy();
  expect(screen.getByLabelText('Noah Park, noah@example.com')).toBeTruthy();
  const create = screen.getByRole('button', { name: 'Create account' });
  await waitFor(() => expect(create.props.accessibilityState.disabled).toBe(false));
  fireEvent.press(create);
  expect(await today()).toBeTruthy();
  expect(bodies[1]).toEqual({ id_token: 'google-proof', create_account: true });
});

test('J13c: an email with a POS password asks for it once', async () => {
  answers = [no('google_password_required'), no('google_password_incorrect', 403), yes()];
  startApp();
  await google();
  expect(await screen.findByRole('header', { name: 'You already have an account' })).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('POS password'), 'not the password');
  fireEvent.press(screen.getByRole('button', { name: 'Connect Google' }));
  expect(await screen.findByText('That password isn’t right. Try again.')).toBeTruthy();
  await waitFor(() => expect(screen.getByLabelText('POS password').props.value).toBe(''));
  fireEvent.changeText(screen.getByLabelText('POS password'), 'the right password');
  fireEvent.press(screen.getByRole('button', { name: 'Connect Google' }));
  expect(await today()).toBeTruthy();
  expect(bodies[2]).toEqual({
    id_token: 'google-proof',
    create_account: false,
    password: 'the right password',
  });
});

test('J13d: closing Google changes nothing, and an old answer asks again', async () => {
  mockGoogle.signIn.mockResolvedValueOnce({ type: 'cancelled', data: null });
  answers = [no('google_password_required'), no('google_credential_invalid', 400)];
  startApp();
  await google();
  expect(await screen.findByText('Google was closed. Nothing changed.')).toBeTruthy();
  await google();
  fireEvent.changeText(await screen.findByLabelText('POS password'), 'the right password');
  fireEvent.press(screen.getByRole('button', { name: 'Connect Google' }));
  expect(await screen.findByRole('header', { name: 'Once more with Google' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy();
});
