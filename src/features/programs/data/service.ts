import { ApiError, createAuthorizedHttpClient } from '@/api';
import type { HttpRequest } from '@/api/client';
import { appConfig } from '@/config/env';
import type { CreateProgramBody, EditProgramBody, LogDayBody } from '../types';
import { requireOverview, requireProgram, requireWeek } from './validation';

type Request = <R, B = never>(input: HttpRequest<B>) => Promise<R>;
type Action = { timezone: string; expected_version: number };

const ROOT = '/api/v1/programs';
const pathOf = (id: string) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    throw new ApiError('configuration', 'Invalid program.');
  return `${ROOT}/${id}`;
};

export function createProgramsService(request: Request) {
  const read = (path: string, credential: string, timezone: string, signal?: AbortSignal) =>
    request<unknown>({
      path,
      method: 'GET',
      query: { timezone },
      credential,
      signal,
      expectedStatuses: [200],
    });
  const send = <B>(
    method: 'POST' | 'PUT' | 'PATCH',
    path: string,
    credential: string,
    body: B,
    idempotencyKey?: string,
  ) =>
    request<unknown, B>({
      path,
      method,
      credential,
      body,
      ...(idempotencyKey ? { idempotencyKey } : {}),
      expectedStatuses: [idempotencyKey ? 201 : 200],
    });
  return {
    overview: async (credential: string, timezone: string, signal?: AbortSignal) =>
      requireOverview(await read(ROOT, credential, timezone, signal)),
    program: async (credential: string, id: string, timezone: string, signal?: AbortSignal) =>
      requireProgram(await read(pathOf(id), credential, timezone, signal)),
    week: async (
      credential: string,
      id: string,
      number: number,
      timezone: string,
      signal?: AbortSignal,
    ) => requireWeek(await read(`${pathOf(id)}/weeks/${number}`, credential, timezone, signal)),
    create: async (credential: string, body: CreateProgramBody, key: string) =>
      requireProgram(await send('POST', ROOT, credential, body, key)),
    edit: async (credential: string, id: string, body: EditProgramBody) =>
      requireProgram(await send('PUT', pathOf(id), credential, body)),
    act: async (credential: string, id: string, action: 'pause' | 'resume' | 'end', body: Action) =>
      requireProgram(await send('POST', `${pathOf(id)}/${action}`, credential, body)),
    logDay: async (credential: string, id: string, date: string, body: LogDayBody) =>
      requireProgram(await send('PATCH', `${pathOf(id)}/days/${date}`, credential, body)),
    remove: async (credential: string, id: string) => {
      await request<unknown>({
        path: pathOf(id),
        method: 'DELETE',
        credential,
        expectedStatuses: [204],
      });
    },
  };
}
export type ProgramsService = ReturnType<typeof createProgramsService>;

export const programsService = createProgramsService(
  createAuthorizedHttpClient({ baseUrl: appConfig.apiUrl }),
);
