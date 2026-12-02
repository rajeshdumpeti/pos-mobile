import { mapOnboardingFailure } from './failure';
export async function recoverOnboardingFailure(
  error: unknown,
  { refetch }: { refetch: () => Promise<unknown> },
) {
  const failure = mapOnboardingFailure(error);
  // A 401 is handled once, for every feature, by the shared authorized client.
  if (failure.kind === 'conflict' || failure.kind === 'timeout') await refetch();
  return { failure, reviewRequired: failure.kind === 'conflict' || failure.kind === 'timeout' };
}
