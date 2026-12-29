import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { task } from '../testFixtures';
import { useBoardActions } from './useBoardActions';

const mockService = { update: jest.fn(), create: jest.fn() };
jest.mock('../../PlanningProvider', () => ({
  ...jest.requireActual('../../PlanningProvider'),
  usePlanning: () => ({
    account: 'account',
    service: mockService,
    credential: () => 'token',
    current: () => true,
    recover: jest.fn(),
  }),
}));

/** The real server answers in UTC and refuses a time without the offset of the task's timezone. */
it('gives the server its times back in the timezone of the task', async () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useBoardActions(undefined, 'America/New_York', false), {
    wrapper,
  });
  const item = task('Dentist', {
    scheduled_start_at: '2027-01-18T15:00:00Z',
    scheduled_end_at: '2027-01-18T15:30:00Z',
  });
  mockService.update.mockResolvedValue(item);
  mockService.create.mockResolvedValue(item);
  await act(async () => {
    await result.current.move(item, {
      date: item.scheduled_for_date,
      start: item.scheduled_start_at,
      end: item.scheduled_end_at,
    });
    await result.current.restore(item);
  });
  const times = {
    scheduled_start_at: '2027-01-18T10:00:00-05:00',
    scheduled_end_at: '2027-01-18T10:30:00-05:00',
  };
  expect(mockService.update.mock.calls[0][2]).toMatchObject(times);
  expect(mockService.create.mock.calls[0][1]).toMatchObject(times);
});
