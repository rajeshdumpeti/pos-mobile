import { ModalGlassField } from '@/design-system/daylight';
import { PrivacyDataScreen } from '@/features/app-shell/ShellScreens';

// Opened over the Profile side panel, which is a transparent modal. This page must cover it, so it
// draws its own copy of the colour field over an opaque base (like the other full-screen pages).
export default function Privacy() {
  return (
    <ModalGlassField>
      <PrivacyDataScreen />
    </ModalGlassField>
  );
}
