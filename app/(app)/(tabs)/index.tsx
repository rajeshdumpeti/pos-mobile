import { isNewTodayBuildEnabled } from '@/config/env';
import { TodayBoardScreen } from '@/features/today/board/TodayBoardScreen';
import { TodayScreen } from '@/features/today/TodayScreen';
export default function Today() {
  return isNewTodayBuildEnabled() ? <TodayBoardScreen /> : <TodayScreen />;
}
