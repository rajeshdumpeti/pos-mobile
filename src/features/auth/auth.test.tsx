import React from 'react';
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet as RNStyleSheet,
} from 'react-native';
import { act, fireEvent, render, renderHook, waitFor, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider, createTheme } from '@/design-system/theme';
import { CodeEntry } from './components/CodeEntry';
import { PasswordField } from './components/AuthFields';
import { AuthAction } from './components/AuthAction';
import { AuthScaffold } from './components/AuthScaffold';
import { useAuthReducedMotion } from './presentation/useAuthMotion';
import { VerifyEmailScreen } from './screens/VerifyEmailScreen';
import { CreateAccountScreen } from './screens/CreateAccountScreen';
import { ForgotPasswordScreen } from './screens/ForgotPasswordScreen';
import { SignInScreen } from './screens/SignInScreen';
import { ResetPasswordScreen } from './screens/ResetPasswordScreen';
import Welcome from '../../../app/(auth)/welcome';
import CreateAccount from '../../../app/(auth)/create-account';
import SignIn from '../../../app/(auth)/sign-in';
import VerifyEmail from '../../../app/(auth)/verify-email';
import ForgotPassword from '../../../app/(auth)/forgot-password';
import ResetSent from '../../../app/(auth)/reset-link-sent';
import ResetPassword from '../../../app/(auth)/reset-password';
import PasswordUpdated from '../../../app/(auth)/password-updated';
import Offline from '../../../app/(auth)/offline';
import RateLimited from '../../../app/(auth)/too-many-attempts';
import Security from '../../../app/(auth)/security-state';
import AuthLayout from '../../../app/(auth)/_layout';
import { createQueryClient } from '@/lib/query/queryClient';
import {
  AuthenticationIntegrationProvider,
  authQueryKeys,
  createGoogleWorkflow,
  createRegistrationWorkflow,
} from './integration';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockNavigate = jest.fn();
const mockBack = jest.fn();
const mockDismiss = jest.fn();
const mockCanGoBack = jest.fn(() => true);
const mockCanDismiss = jest.fn(() => true);
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  const Stack = ({
    children,
    screenOptions,
  }: {
    children: React.ReactNode;
    screenOptions: object;
  }) => (
    <Text testID="auth-stack" {...screenOptions}>
      {children}
    </Text>
  );
  Stack.Screen = ({ name, options }: { name: string; options: object }) => (
    <Text testID={`route-${name}`} {...options} />
  );
  return {
    Redirect: ({ href }: { href: string }) => <Text>{`redirect:${href}`}</Text>,
    usePathname: () => '/welcome',
    useLocalSearchParams: () => ({}),
    useRouter: () => ({
      push: mockPush,
      replace: mockReplace,
      navigate: mockNavigate,
      back: mockBack,
      dismiss: mockDismiss,
      canGoBack: mockCanGoBack,
      canDismiss: mockCanDismiss,
    }),
    Stack,
  };
});
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  useReducedMotion: () => false,
}));
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
};
const registration = createRegistrationWorkflow({
  getRegistrationPolicy: jest.fn(async () => ({
    legal_consent_required: false,
    legal_policy_status: 'deferred_nonproduction' as const,
    terms_version: null,
    terms_url: null,
    privacy_version: null,
    privacy_url: null,
  })),
  register: jest.fn(),
  verifyEmail: jest.fn(),
  resendVerification: jest.fn(),
  changeUnverifiedEmail: jest.fn(),
} as never);
let mockBefore = false;
const queryClient = createQueryClient();
const passwordRecovery = {
  request: jest.fn(),
  acceptToken: jest.fn(() => true),
  confirm: jest.fn(),
  finishTerminalFailure: jest.fn(),
  clear: jest.fn(),
  getState: () => 'missing' as const,
  subscribe: () => () => undefined,
};
function wrap(children: React.ReactNode, preference: 'light' | 'dark' = 'light') {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider preference={preference}>
        <QueryClientProvider client={queryClient}>
          <AuthenticationIntegrationProvider
            capabilities={{
              inspectBootstrap: jest.fn(),
              clearCredentials: jest.fn(),
              registration,
              session: {
                getState: () => ({ status: 'signedOut' as const }),
                subscribe: () => () => undefined,
                initialize: jest.fn(async () => undefined),
                retryRestoration: jest.fn(async () => undefined),
                signIn: jest.fn(),
                signInWithGoogle: jest.fn(),
                refresh: jest.fn(),
                renewIfNeeded: jest.fn(),
                renewAfterUnauthorized: jest.fn(),
                subscribeRenewed: jest.fn(() => () => undefined),
                logout: jest.fn(),
                logoutAll: jest.fn(),
                rename: jest.fn(),
                clear: jest.fn(),
              },
              passwordRecovery,
              google: createGoogleWorkflow(
                {
                  available: () => false,
                  choose: jest.fn(),
                  forget: jest.fn(),
                  disconnect: jest.fn(),
                },
                { signInWithGoogle: jest.fn() },
              ),
              signedInBefore: { get: () => mockBefore, subscribe: () => () => undefined },
              connectivity: {
                getState: () => 'unknown',
                subscribe: () => () => undefined,
              },
            }}
          >
            {children}
          </AuthenticationIntegrationProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
async function awaitRegistrationPolicy() {
  await waitFor(() =>
    expect(queryClient.isFetching({ queryKey: authQueryKeys.registrationPolicy })).toBe(0),
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  mockBefore = false;
  mockCanGoBack.mockReturnValue(true);
  mockCanDismiss.mockReturnValue(true);
});
const routes = [
  Welcome,
  CreateAccount,
  SignIn,
  VerifyEmail,
  ForgotPassword,
  ResetSent,
  ResetPassword,
  PasswordUpdated,
  Offline,
  RateLimited,
  Security,
];

test.each(routes)('%p renders safely in both themes without excluded controls', async (Route) => {
  for (const mode of ['light', 'dark'] as const) {
    const view = render(wrap(<Route />, mode));
    expect(view.getByRole('header')).toBeTruthy();
    expect(
      view.queryByText(
        /Apple|Google|Remember Me|biometric|Face ID|fingerprint|Touch ID|MFA|passkey|Account Locked|Permission Denied|Quick Access|Contact Support/i,
      ),
    ).toBeNull();
    expect(view.UNSAFE_getByType(KeyboardAvoidingView)).toBeTruthy();
    expect(view.UNSAFE_getByType(ScrollView).props.keyboardShouldPersistTaps).toBe('handled');
    if (Route === CreateAccount) {
      await awaitRegistrationPolicy();
    }
    await act(async () => {});
    view.unmount();
  }
});
test.each([
  [
    false,
    'Welcome to POS',
    ['Sign up with email', '/(auth)/create-account'],
    ['Already have an account? Sign in', '/(auth)/sign-in'],
  ],
  [
    true,
    'Welcome back',
    ['Sign in with email', '/(auth)/sign-in'],
    ['New here? Create account', '/(auth)/create-account'],
  ],
] as const)('Welcome, signed in before: %p', async (before, title, main, other) => {
  mockBefore = before;
  const view = render(wrap(<Welcome />));
  expect(view.getByRole('header', { name: title })).toBeTruthy();
  expect(view.getAllByRole('button')).toHaveLength(2);
  const button = view.getByRole('button', { name: main[0] });
  expect(within(button).getByText(main[0])).toHaveStyle({
    color: createTheme('light').daylight.colors.onAccent,
  });
  fireEvent.press(button);
  expect(mockPush).toHaveBeenLastCalledWith(main[1]);
  fireEvent.press(view.getByRole('button', { name: other[0] }));
  expect(mockPush).toHaveBeenLastCalledWith(other[1]);
  await act(async () => {});
});

test('password visibility changes secure entry and announces checked state', async () => {
  const view = render(wrap(<PasswordField label="Password" value="" />));
  const toggle = view.getByRole('switch', { name: 'Password visibility' });
  expect(toggle.props.accessibilityState.checked).toBe(false);
  expect(view.getByLabelText('Password').props.secureTextEntry).toBe(true);
  fireEvent.press(toggle);
  expect(view.getByLabelText('Password').props.secureTextEntry).toBe(false);
  expect(view.getByRole('switch').props.accessibilityState.checked).toBe(true);
  fireEvent.press(toggle);
  expect(view.getByLabelText('Password').props.secureTextEntry).toBe(true);
  await act(async () => {});
});
test('password visibility control has an inset trailing margin and back uses an icon button', async () => {
  const view = render(
    wrap(
      <>
        <SignIn />
        <CreateAccount />
      </>,
    ),
  );
  expect(view.getAllByRole('button', { name: 'Back' }).length).toBeGreaterThan(0);
  await awaitRegistrationPolicy();
  const eye = view.getAllByRole('switch', { name: 'Password visibility' })[0];
  expect(eye).toBeTruthy();
  expect(view.getAllByLabelText('Password')[0]).toHaveStyle({ paddingRight: 54 });
  await act(async () => {});
});
test('one accessible code input preserves zeroes, filters paste and supports deletion', async () => {
  const view = render(wrap(<CodeEntry />));
  const input = view.getByLabelText('Six-digit verification code');
  fireEvent.changeText(input, '0a1 2-34567');
  expect(input.props.value).toBe('012345');
  expect(input.props.accessibilityValue.text).toBe('6 of 6 digits entered');
  fireEvent.changeText(input, '01234');
  expect(input.props.value).toBe('01234');
  fireEvent(input, 'focus');
  expect(
    view.getByTestId('code-cell-5', { includeHiddenElements: true }).props.style.borderColor,
  ).toBe(createTheme('light').daylight.colors.accent);
  fireEvent.changeText(input, '');
  expect(input.props.accessibilityValue.text).toBe('0 of 6 digits entered');
  await act(async () => {});
});
test('scaffold is transparent over the shared field and has a decorative sun mark', async () => {
  const view = render(
    wrap(<AuthScaffold title="Example" subtitle="Description" sun={0.5} />, 'dark'),
  );
  expect(
    RNStyleSheet.flatten(view.getByTestId('auth-scaffold').props.style).backgroundColor,
  ).toBeUndefined();
  expect(
    view.getByTestId('auth-mark', { includeHiddenElements: true }).props
      .accessibilityElementsHidden,
  ).toBe(true);
  await act(async () => {});
});
test('input focus has a semantic ring and forms remain editable without submitting', async () => {
  const view = render(wrap(<SignIn />));
  const email = view.getByLabelText('Email');
  fireEvent.changeText(email, '');
  fireEvent(email, 'focus', {});
  expect(email).toHaveStyle({ borderColor: createTheme('light').daylight.colors.accent });
  fireEvent.press(view.getByRole('button', { name: 'Sign in' }));
  expect(mockPush).not.toHaveBeenCalled();
  fireEvent.press(view.getByRole('button', { name: 'Forgot password?' }));
  expect(mockNavigate).toHaveBeenCalledWith('/(auth)/forgot-password');
  await act(async () => {});
});
test('forgot password has modal navigation with a functional close and cold-entry fallback', async () => {
  const layout = render(wrap(<AuthLayout />));
  expect(layout.getByTestId('route-forgot-password').props.presentation).toBe('modal');
  layout.unmount();
  const view = render(wrap(<ForgotPassword />));
  fireEvent.press(view.getByRole('button', { name: 'Close' }));
  expect(mockDismiss).toHaveBeenCalledTimes(1);
  mockCanDismiss.mockReturnValue(false);
  fireEvent.press(view.getByRole('button', { name: 'Close' }));
  expect(mockReplace).toHaveBeenCalledWith('/(auth)/sign-in');
  expect(view.queryByText(/24.hour/i)).toBeNull();
  await act(async () => {});
});
test.each([
  [SignIn, 'Sign in'],
  [CreateAccount, 'Create account'],
] as const)('%p back falls safely to Welcome after direct entry', async (Route, heading) => {
  mockCanGoBack.mockReturnValue(false);
  const view = render(wrap(<Route />));
  if (Route === CreateAccount) {
    await awaitRegistrationPolicy();
  }
  expect(view.getByRole('header', { name: heading })).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: 'Back' }));
  expect(mockReplace).toHaveBeenCalledWith('/(auth)/welcome');
  expect(mockBack).not.toHaveBeenCalled();
  await act(async () => {});
});

test('Forgot Password navigation uses one reusable modal destination', async () => {
  const view = render(wrap(<SignIn />));
  fireEvent.press(view.getByRole('button', { name: 'Forgot password?' }));
  expect(mockNavigate).toHaveBeenCalledWith('/(auth)/forgot-password');
  expect(mockPush).not.toHaveBeenCalledWith('/(auth)/forgot-password');
  await act(async () => {});
});
test('reset acknowledgement remains conditional and never identifies an address', async () => {
  const view = render(wrap(<ResetSent />));
  expect(view.getByText(/^If this email has a POS password, a link is on its way/)).toBeTruthy();
  expect(view.queryByText(/@|successfully sent|has been sent|account exists/i)).toBeNull();
  await act(async () => {});
});
test('a saved password leads only to Sign in', async () => {
  const view = render(wrap(<PasswordUpdated />));
  fireEvent.press(view.getByRole('button', { name: 'Sign in' }));
  expect(mockReplace).toHaveBeenCalledWith('/(auth)/sign-in');
  expect(mockPush).not.toHaveBeenCalled();
  expect(view.getByRole('header', { name: 'Password saved' })).toBeTruthy();
  await act(async () => {});
});
test.each([Offline, RateLimited, Security])(
  'recovery does not retry or reveal internals',
  async (Route) => {
    const view = render(wrap(<Route />));
    expect(view.getByRole('button', { name: 'Try again' })).toBeDisabled();
    fireEvent.press(view.getByRole('button', { name: 'Try again' }));
    expect(mockPush).not.toHaveBeenCalled();
    expect(
      view.queryByText(/token|session|429|503|invalid_credentials|locked|disabled account/i),
    ).toBeNull();
    if (Route === RateLimited) expect(view.getByLabelText('Retry time unavailable')).toBeTruthy();
    await act(async () => {});
  },
);
test('verification absent or unmasked data is safely omitted', async () => {
  const view = render(wrap(<VerifyEmailScreen maskedEmail={null} />));
  expect(view.getByText(/We sent a 6-digit code to/)).toHaveTextContent(/your email/);
  view.rerender(wrap(<VerifyEmailScreen maskedEmail="unmasked" />));
  expect(view.queryByText(/unmasked/)).toBeNull();
  await act(async () => {});
});
test('a new password counts down in characters, and the second one is compared while typing', async () => {
  const view = render(
    wrap(<CreateAccountScreen policy={{ mode: 'deferred', legalConsentRequired: false }} />),
  );
  const password = view.getByLabelText('Password');
  const again = view.getByLabelText('Confirm password');
  expect(view.getByText('At least 15 characters. A short sentence works well.')).toBeTruthy();
  fireEvent.changeText(password, 'sunrise');
  expect(view.getByText('8 more characters')).toBeTruthy();
  // An emoji is one character for the person and for the server.
  fireEvent.changeText(password, 'sunrise hills 🌅');
  expect(view.getByText('Long enough')).toBeTruthy();
  fireEvent.changeText(password, 'sunrise');
  await act(async () => void fireEvent(password, 'blur'));
  await view.findByText('Too short: 8 more characters needed.');
  fireEvent.changeText(password, 'sunrise over hills');
  fireEvent.changeText(again, 'sunrise');
  expect(view.queryByText('The passwords don’t match.')).toBeNull();
  fireEvent.changeText(again, 'sunset');
  expect(view.getByText('The passwords don’t match.')).toBeTruthy();
  fireEvent.changeText(again, 'sunrise over hills');
  expect(view.getByText('They match')).toBeTruthy();
  await act(async () => {});
});

test('unbound actions are disabled and loading-ready actions expose busy semantics', async () => {
  const view = render(wrap(<AuthAction label="Continue" />));
  expect(view.getByRole('button')).toBeDisabled();
  view.rerender(wrap(<AuthAction label="Continue" loading onPress={jest.fn()} />));
  expect(view.getByRole('button').props.accessibilityState.busy).toBe(true);
  await act(async () => {});
});
test('reduced motion follows system updates', async () => {
  const check = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  let listener: ((value: boolean) => void) | undefined;
  const remove = jest.fn();
  const subscribe = jest
    .spyOn(AccessibilityInfo, 'addEventListener')
    .mockImplementation((_event, callback) => {
      listener = callback as unknown as (value: boolean) => void;
      return { remove } as unknown as ReturnType<typeof AccessibilityInfo.addEventListener>;
    });
  const hook = renderHook(useAuthReducedMotion);
  await waitFor(() => expect(hook.result.current).toBe(false));
  act(() => listener?.(true));
  expect(hook.result.current).toBe(true);
  hook.unmount();
  expect(remove).toHaveBeenCalled();
  check.mockRestore();
  subscribe.mockRestore();
});

test('tapping the button with something missing says what, and sends nothing', async () => {
  const send = jest.fn();
  const signIn = render(wrap(<SignInScreen onSubmitIntent={send} />));
  fireEvent.press(signIn.getByRole('button', { name: 'Sign in' }));
  await signIn.findByText('Enter your email.');
  expect(signIn.getByText('Enter your password.')).toBeTruthy();
  signIn.unmount();
  const code = render(wrap(<VerifyEmailScreen onSubmitIntent={send} />));
  fireEvent.press(code.getByRole('button', { name: 'Continue' }));
  await code.findByText('Enter all 6 digits.');
  code.unmount();
  const reset = render(wrap(<ResetPasswordScreen link="ready" onSubmitIntent={send} />));
  fireEvent.press(reset.getByRole('button', { name: 'Save new password' }));
  await reset.findByText('Choose a password with at least 15 characters.');
  expect(reset.getByText('Type the password again.')).toBeTruthy();
  expect(send).not.toHaveBeenCalled();
});

test('without a verification in progress the page leads back to Sign in', async () => {
  const view = render(wrap(<VerifyEmail />));
  fireEvent.press(view.getByRole('button', { name: 'Go to sign in' }));
  expect(mockReplace).toHaveBeenCalledWith('/(auth)/sign-in');
  await act(async () => {});
});

test('Forgot password checks the email first and then sends it', async () => {
  const send = jest.fn(async () => true);
  const view = render(wrap(<ForgotPasswordScreen onSubmitIntent={send} />));
  const action = view.getByRole('button', { name: 'Email me a link' });
  const email = view.getByLabelText('Email');
  expect(email.props).toEqual(
    expect.objectContaining({
      keyboardType: 'email-address',
      autoCapitalize: 'none',
      autoCorrect: false,
      textContentType: 'emailAddress',
      autoComplete: 'email',
      secureTextEntry: false,
    }),
  );
  fireEvent.changeText(email, 'tester');
  fireEvent.press(action);
  await view.findByText(/This email looks incomplete/);
  expect(send).not.toHaveBeenCalled();
  fireEvent.changeText(email, 'tester@example.com');
  fireEvent.press(action);
  await waitFor(() => expect(send).toHaveBeenCalledWith({ email: 'tester@example.com' }));
  await act(async () => {});
});

test('Sign In submits once while pending and clears the password after completion', async () => {
  let finish: ((value: boolean) => void) | undefined;
  const handler = jest.fn(() => new Promise<boolean>((resolve) => void (finish = resolve)));
  const view = render(wrap(<SignInScreen onSubmitIntent={handler} />));
  fireEvent.changeText(view.getByLabelText('Email'), 'person@example.test');
  fireEvent.changeText(view.getByLabelText('Password'), 'user-entered-value');
  const action = view.getByRole('button', { name: 'Sign in' });
  await waitFor(() => expect(action).toBeEnabled());
  fireEvent.press(action);
  fireEvent.press(action);
  await waitFor(() => expect(handler).toHaveBeenCalledTimes(1));
  await act(async () => finish?.(true));
  await waitFor(() => expect(view.getByLabelText('Password').props.value).toBe(''));
});

test('a wrong password is said in one way, and only the password is typed again', async () => {
  const failure = {
    kind: 'operation',
    category: 'invalidCredentials',
    code: 'invalid_credentials',
    message: 'Email or password isn’t right. Try again, or reset your password.',
  } as const;
  const view = render(wrap(<SignInScreen />));
  fireEvent.changeText(view.getByLabelText('Email'), 'person@example.test');
  fireEvent.changeText(view.getByLabelText('Password'), 'something wrong');
  view.rerender(wrap(<SignInScreen failure={failure} />));
  expect(view.getByRole('alert')).toHaveTextContent(failure.message);
  await waitFor(() => expect(view.getByLabelText('Password').props.value).toBe(''));
  expect(view.getByLabelText('Email').props.value).toBe('person@example.test');
});

test('without internet everything typed stays, and trying again is one tap', async () => {
  const send = jest.fn(async () => false);
  const view = render(wrap(<SignInScreen onSubmitIntent={send} />));
  fireEvent.changeText(view.getByLabelText('Email'), 'person@example.test');
  fireEvent.changeText(view.getByLabelText('Password'), 'the right password');
  view.rerender(
    wrap(
      <SignInScreen
        onSubmitIntent={send}
        failure={{ kind: 'transport', category: 'offline', message: 'You’re offline.' }}
      />,
    ),
  );
  expect(view.getByLabelText('Password').props.value).toBe('the right password');
  fireEvent.press(view.getByRole('button', { name: 'Try again' }));
  await waitFor(() =>
    expect(send).toHaveBeenCalledWith({
      email: 'person@example.test',
      password: 'the right password',
    }),
  );
  await act(async () => {});
});

test('too many tries: the time counts down, the button waits, and then the page is free again', async () => {
  const failure = {
    kind: 'operation',
    category: 'rateLimited',
    code: 'rate_limited',
    message: 'Too many tries. Please wait a moment.',
  } as const;
  const view = render(wrap(<SignInScreen failure={failure} wait={854} />));
  expect(view.getByText(/Try again in 14:14\./)).toBeTruthy();
  expect(view.getByRole('button', { name: 'Sign in' })).toBeDisabled();
  view.rerender(wrap(<SignInScreen failure={failure} wait={0} />));
  expect(view.queryByRole('alert')).toBeNull();
  expect(view.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  await act(async () => {});
});

test('after the email code Sign in says how it went', async () => {
  const view = render(wrap(<SignInScreen notice="verified" />));
  expect(view.getByText('Email confirmed. Now sign in with your new password.')).toBeTruthy();
  view.rerender(wrap(<SignInScreen notice="alreadyRegistered" />));
  expect(view.getByText(/You already have an account with this email/)).toBeTruthy();
  await act(async () => {});
});

test('field errors wait for interaction and corrected fields revalidate', async () => {
  const view = render(wrap(<SignIn />));
  expect(view.queryByText('This email looks incomplete. Example: name@mail.com')).toBeNull();
  const email = view.getByLabelText('Email');
  fireEvent.changeText(email, 'invalid');
  expect(view.queryByText('This email looks incomplete. Example: name@mail.com')).toBeNull();
  fireEvent(email, 'blur');
  await waitFor(() => expect(view.getByRole('alert')).toBeTruthy());
  await act(async () => {
    fireEvent.changeText(email, 'tester@example.com');
    fireEvent(email, 'blur');
  });
  await waitFor(() =>
    expect(view.queryByText('This email looks incomplete. Example: name@mail.com')).toBeNull(),
  );
});

test('verification readiness is schema-derived and preserves leading zero', async () => {
  const verify = jest.fn();
  const codeView = render(wrap(<VerifyEmailScreen onSubmitIntent={verify} />));
  const continueAction = codeView.getByRole('button', { name: 'Continue' });
  fireEvent.changeText(codeView.getByLabelText('Six-digit verification code'), '012345');
  await waitFor(() => expect(continueAction).toBeEnabled());
  fireEvent.press(continueAction);
  await waitFor(() => expect(verify).toHaveBeenCalledWith({ code: '012345' }));
  codeView.unmount();
});

test('a reset link that no longer works offers a new one', async () => {
  const clear = jest.fn();
  const view = render(wrap(<ResetPasswordScreen link="expired" onClear={clear} />));
  expect(view.getByRole('header', { name: 'This link has expired' })).toBeTruthy();
  expect(view.queryByLabelText('New password')).toBeNull();
  fireEvent.press(view.getByRole('button', { name: 'Email me a new link' }));
  expect(clear).toHaveBeenCalled();
  expect(mockReplace).toHaveBeenCalledWith('/(auth)/forgot-password');
  await act(async () => {});
});

test('a password the server knows from lists is refused at the field, until it is changed', async () => {
  const failure = {
    kind: 'operation',
    category: 'securityDenied',
    code: 'password_rejected',
    message: 'This password is too common. Try a short sentence.',
  } as const;
  const view = render(wrap(<ResetPasswordScreen link="ready" failure={failure} />));
  expect(view.getAllByText(failure.message)).toHaveLength(1);
  fireEvent.changeText(view.getByLabelText('New password'), 'sunrise over hills');
  expect(view.queryByText(failure.message)).toBeNull();
  await act(async () => {});
});

test('reset-password submits once while pending and clears sensitive fields after success', async () => {
  let finishSubmission: ((value: boolean) => void) | undefined;
  const handler = jest.fn(
    () =>
      new Promise<boolean>((resolve) => {
        finishSubmission = resolve;
      }),
  );
  const view = render(wrap(<ResetPasswordScreen link="ready" onSubmitIntent={handler} />));
  const password = view.getByLabelText('New password');
  const confirmation = view.getByLabelText('Confirm password');
  const action = view.getByRole('button', { name: 'Save new password' });
  fireEvent.changeText(password, 'valid-password-value');
  fireEvent.changeText(confirmation, 'valid-password-value');
  await waitFor(() => expect(action).toBeEnabled());

  fireEvent.press(action);
  fireEvent.press(action);
  await waitFor(() => expect(handler).toHaveBeenCalledTimes(1));
  expect(handler).toHaveBeenCalledWith({ newPassword: 'valid-password-value' });

  await act(async () => finishSubmission?.(true));
  await waitFor(() => expect(password.props.value).toBe(''));
  expect(confirmation.props.value).toBe('');
});

test('create-account intent excludes the UI-only confirmation password', async () => {
  const handler = jest.fn();
  const view = render(
    wrap(
      <CreateAccountScreen
        onSubmitIntent={handler}
        policy={{ mode: 'deferred', legalConsentRequired: false }}
      />,
    ),
  );
  fireEvent.changeText(view.getByLabelText('Full name'), 'POS Tester');
  fireEvent.changeText(view.getByLabelText('Email'), 'tester@example.com');
  fireEvent.changeText(view.getByLabelText('Password'), 'fifteen-characters');
  fireEvent.changeText(view.getByLabelText('Confirm password'), 'fifteen-characters');
  const action = view.getByRole('button', { name: 'Create account' });
  await waitFor(() => expect(action).toBeEnabled());
  fireEvent.press(action);
  await waitFor(() =>
    expect(handler).toHaveBeenCalledWith({
      displayName: 'POS Tester',
      email: 'tester@example.com',
      password: 'fifteen-characters',
    }),
  );
});

test('both documents are asked for, and nothing is sent before', async () => {
  const send = jest.fn();
  const view = render(
    wrap(
      <CreateAccountScreen
        onSubmitIntent={send}
        policy={{
          mode: 'required',
          legalConsentRequired: true,
          termsVersion: 'terms-v1',
          termsUrl: 'https://legal.example.test/terms',
          privacyVersion: 'privacy-v1',
          privacyUrl: 'https://legal.example.test/privacy',
        }}
      />,
    ),
  );
  const terms = view.getByRole('checkbox', { name: 'I accept the Terms of Service' });
  const privacy = view.getByRole('checkbox', { name: 'I accept the Privacy Policy' });
  expect(terms.props.accessibilityState.checked).toBe(false);
  expect(privacy.props.accessibilityState.checked).toBe(false);
  expect(view.getByRole('link', { name: 'Terms of Service' })).toBeEnabled();
  expect(view.getByRole('link', { name: 'Privacy Policy' })).toBeEnabled();
  fireEvent.changeText(view.getByLabelText('Full name'), 'POS Tester');
  fireEvent.changeText(view.getByLabelText('Email'), 'tester@example.com');
  fireEvent.changeText(view.getByLabelText('Password'), 'fifteen-characters');
  fireEvent.changeText(view.getByLabelText('Confirm password'), 'fifteen-characters');
  const create = view.getByRole('button', { name: 'Create account' });
  fireEvent.press(create);
  await view.findByText('Accept both to go on.');
  fireEvent.press(terms);
  expect(view.getByText('Accept both to go on.')).toBeTruthy();
  fireEvent.press(privacy);
  expect(view.queryByText('Accept both to go on.')).toBeNull();
  expect(send).not.toHaveBeenCalled();
  fireEvent.press(create);
  await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  await act(async () => {});
});

test('system reduced motion removes navigation animations', async () => {
  const check = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const view = render(
    wrap(
      <>
        <AuthLayout />
        <Welcome />
      </>,
    ),
  );
  await waitFor(() => expect(view.getByTestId('auth-stack').props.animation).toBe('none'));
  expect(view.getByTestId('route-forgot-password').props.animation).toBe('none');
  check.mockRestore();
});
