// eslint-disable-next-line @typescript-eslint/no-require-imports
const extend = require('../../app.config.js') as (input: { config: object }) => {
  plugins?: unknown[];
};
const name = 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID';
afterEach(() => void delete process.env[name]);

test('without a Google client ID the build is exactly app.json', () => {
  const config = { name: 'POS', plugins: ['expo-router'] };
  expect(extend({ config })).toBe(config);
});

test('with one, only the way back from Google is added', () => {
  process.env[name] = '123-abc.apps.googleusercontent.com';
  expect(extend({ config: { plugins: ['expo-router'] } }).plugins).toEqual([
    'expo-router',
    [
      '@react-native-google-signin/google-signin',
      { iosUrlScheme: 'com.googleusercontent.apps.123-abc' },
    ],
  ]);
});

test('a wrong value stops the build', () => {
  process.env[name] = 'GOCSPX-something';
  expect(() => extend({ config: {} })).toThrow('is not a Google client ID');
});
