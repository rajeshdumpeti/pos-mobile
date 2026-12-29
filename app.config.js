/* global module, process */
// app.json stays the source of everything. This adds only what depends on an environment variable:
// the address Google uses to come back to the app. Without the variable nothing changes.
const CLIENT_ID = /^([0-9]+-[a-z0-9]+)\.apps\.googleusercontent\.com$/;

module.exports = ({ config }) => {
  const id = (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '').trim();
  if (!id) return config;
  const match = CLIENT_ID.exec(id);
  if (!match) throw new Error('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is not a Google client ID.');
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      [
        '@react-native-google-signin/google-signin',
        { iosUrlScheme: `com.googleusercontent.apps.${match[1]}` },
      ],
    ],
  };
};
