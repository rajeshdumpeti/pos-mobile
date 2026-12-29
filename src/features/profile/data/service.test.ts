import { createProfileService } from './service';

const profile = { display_name: 'Sam', email: 'sam@example.com', weight_unit: 'kg' };
const summary = {
  tasks: 1,
  workouts: 2,
  water_days: 3,
  focus_minutes: 4,
  reviews: 5,
  programs: 6,
};

test('reads and changes with the agreed calls', async () => {
  const request = jest.fn(async (_input: object): Promise<unknown> => profile);
  const service = createProfileService(request as never);
  await expect(service.profile('t')).resolves.toEqual(profile);
  await service.change('t', { weight_unit: 'lb' });
  expect(request).toHaveBeenLastCalledWith(
    expect.objectContaining({
      path: '/api/v1/account/profile',
      method: 'PATCH',
      body: { weight_unit: 'lb' },
    }),
  );
  request.mockResolvedValue(summary);
  await expect(service.deletionSummary('t')).resolves.toEqual(summary);
});

test('passwords travel only in the body', async () => {
  const request = jest.fn(async (_input: object): Promise<unknown> => undefined);
  const service = createProfileService(request as never);
  await service.changePassword('t', 'old one', 'new one');
  await service.deleteAccount('t', { password: 'old one' });
  expect(request.mock.calls.map(([input]) => input)).toEqual([
    {
      path: '/api/v1/account/password',
      method: 'POST',
      credential: 't',
      body: { current_password: 'old one', new_password: 'new one' },
      expectedStatuses: [204],
    },
    {
      path: '/api/v1/account/deletion',
      method: 'POST',
      credential: 't',
      body: { password: 'old one' },
      expectedStatuses: [204],
    },
  ]);
});

test.each([null, {}, { ...profile, weight_unit: 'stone' }])(
  'a strange answer is an error',
  async (answer) => {
    const service = createProfileService((async () => answer) as never);
    await expect(service.profile('t')).rejects.toMatchObject({ category: 'invalidResponse' });
  },
);
