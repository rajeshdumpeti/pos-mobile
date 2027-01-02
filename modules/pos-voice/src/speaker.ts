import { Platform } from 'react-native';
import { NativeModule, requireNativeModule } from 'expo';

declare class PosSpeakerModule extends NativeModule {
  speak(text: string): Promise<void>;
  stop(): Promise<void>;
}

/** Null on Android, and when the installed dev client was built before this part existed. */
function native(): PosSpeakerModule | null {
  if (Platform.OS !== 'ios') return null;
  try {
    return requireNativeModule<PosSpeakerModule>('PosSpeaker');
  } catch {
    return null;
  }
}

export const canSpeak = () => native() !== null;

/** One short sentence. A problem is the same as silence: it is never the only way to know. */
export async function speak(text: string): Promise<void> {
  try {
    await native()?.speak(text);
  } catch {
    /* The words are on the screen too. */
  }
}
export async function stopSpeaking(): Promise<void> {
  try {
    await native()?.stop();
  } catch {
    /* Nothing to stop. */
  }
}
