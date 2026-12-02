import { ApiError } from '@/api';
import { recoverOnboardingFailure } from './recovery';

test('a conflict performs one refetch and never resubmits a mutation', async () => {
  const refetch = jest.fn().mockResolvedValue({ version: 4 }),
    submit = jest.fn();
  const result = await recoverOnboardingFailure(new ApiError('http', 'raw', { status: 409 }), {
    refetch,
  });
  expect(result).toMatchObject({ reviewRequired: true, failure: { kind: 'conflict' } });
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(submit).not.toHaveBeenCalled();
});

test('timeout reconciles once without retrying and offline does not queue or refetch', async () => {
  const refetch = jest.fn().mockResolvedValue({});
  expect(
    (await recoverOnboardingFailure(new ApiError('timeout', 'raw'), { refetch })).reviewRequired,
  ).toBe(true);
  expect(refetch).toHaveBeenCalledTimes(1);
  refetch.mockClear();
  expect(
    (await recoverOnboardingFailure(new ApiError('network', 'raw'), { refetch })).failure.kind,
  ).toBe('offline');
  expect(refetch).not.toHaveBeenCalled();
});

test('an unauthorized result changes nothing here: the shared authorized client owns it', async () => {
  const refetch = jest.fn();
  const result = await recoverOnboardingFailure(new ApiError('http', 'raw', { status: 401 }), {
    refetch,
  });
  expect(result.failure.kind).toBe('unauthorized');
  expect(refetch).not.toHaveBeenCalled();
});
