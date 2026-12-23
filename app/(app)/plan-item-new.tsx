import { parseGapStart } from '@/features/plan/gapStart';
import { resolveTimeZone } from '@/features/today/time';
import { useLocalSearchParams } from 'expo-router';
import { ModalGlassField } from '@/design-system/daylight';
import { PlanItemFormScreen } from '@/features/today/PlanItemFormScreen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
export default function CreatePlanItem() {
  const params = useLocalSearchParams();
  // A tapped free gap brings its date and start; a bad or past one opens New item as for today.
  const { context, start } = parseGapStart(params, resolveTimeZone());
  // Content-free origin marker for the create request header; anything else is manual.
  const entrySource = params.entry === 'quick_log' ? 'quick_log' : 'manual';
  return (
    <ModalGlassField>
      <SafeAreaProvider>
        <PlanItemFormScreen context={context} prefillStart={start} entrySource={entrySource} />
      </SafeAreaProvider>
    </ModalGlassField>
  );
}
