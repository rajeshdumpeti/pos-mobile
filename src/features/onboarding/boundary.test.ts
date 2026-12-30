import fs from 'node:fs';
import path from 'node:path';

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return files(file);
    return /\.tsx?$/.test(file) && !/\.test\./.test(file) ? [file] : [];
  });
}
const sources = files(__dirname).map((file) => ({
  name: path.basename(file),
  text: fs.readFileSync(file, 'utf8'),
}));

test('onboarding connects to nothing outside POS, and keeps and logs nothing on its own', () => {
  for (const { text } of sources)
    expect(text).not.toMatch(
      /HealthKit|HealthConnect|Calendar\.request|scheduleNotification|AsyncStorage|SecureStore|analytics|console\.(log|info|warn|error)/,
    );
});
test('only the reminder page may ask the phone, and the voice example never listens', () => {
  const asking = sources.filter(({ text }) => /notificationPermissionAdapter/.test(text));
  expect(asking.map(({ name }) => name)).toEqual(['useReminderStep.ts']);
  for (const { text } of sources) expect(text).not.toMatch(/features\/voice/);
});
test('no answer ever travels in a route or a query key', () => {
  for (const { text } of sources)
    expect(text).not.toMatch(
      /useLocalSearchParams|router\.(push|replace)\([^)]*(goal|weight|height|unit)|queryKey[^\n]*(goal|weight|height|unit)/,
    );
});
