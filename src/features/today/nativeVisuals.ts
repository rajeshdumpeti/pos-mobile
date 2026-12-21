import { Platform, UIManager, TurboModuleRegistry } from 'react-native';

export function supportsNativePicker(mode: 'date' | 'time') {
  if (Platform.OS === 'ios') return UIManager.hasViewManagerConfig('RNDateTimePicker');
  if (Platform.OS === 'android')
    return TurboModuleRegistry.get(mode === 'date' ? 'RNCDatePicker' : 'RNCTimePicker') !== null;
  return false;
}
