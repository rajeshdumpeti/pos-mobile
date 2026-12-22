import { ModalGlassField } from '@/design-system/daylight';
import { NotificationPermissionScreen } from '@/features/notification-permission/NotificationPermissionScreen';

export default function Route() {
  return (
    <ModalGlassField>
      <NotificationPermissionScreen />
    </ModalGlassField>
  );
}
