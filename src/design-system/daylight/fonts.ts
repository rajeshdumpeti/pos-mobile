import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { useFonts } from 'expo-font';

import { daylightFontFamilies } from './tokens';

const sources = {
  [daylightFontFamilies.manropeBold]: Manrope_700Bold,
  [daylightFontFamilies.manropeExtraBold]: Manrope_800ExtraBold,
  [daylightFontFamilies.interRegular]: Inter_400Regular,
  [daylightFontFamilies.interMedium]: Inter_500Medium,
  [daylightFontFamilies.interSemiBold]: Inter_600SemiBold,
  [daylightFontFamilies.interBold]: Inter_700Bold,
  [daylightFontFamilies.interExtraBold]: Inter_800ExtraBold,
};

/**
 * Loads Manrope and Inter. True once the fonts are ready, or once loading has failed (the text
 * then falls back to the system font rather than blocking the screen). In RD-M1 only the
 * component gallery calls this; RD-M2 moves it to the app root.
 */
export function useDaylightFonts(): boolean {
  const [loaded, error] = useFonts(sources);
  return loaded || error !== null;
}
