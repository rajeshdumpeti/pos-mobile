import { ModalGlassField } from '@/design-system/daylight';
import { ConnectedForgotPasswordScreen } from '@/features/auth/screens/ForgotPasswordScreen';

export default function Route() {
  return (
    <ModalGlassField>
      <ConnectedForgotPasswordScreen />
    </ModalGlassField>
  );
}
