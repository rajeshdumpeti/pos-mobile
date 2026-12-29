import { useCallback, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { creationKey } from '../../creation';
import { mapPlanningFailure, type PlanningFailureKind } from '../../failure';
import { planningKeys, usePlanning } from '../../PlanningProvider';
import { timestampInZone } from '../../time';
import type { CreatePlanItem, PlanItem, TodayBoard } from '../../types';
import { changeBoard, type BoardChange } from '../logic/change';
import { boardKey } from './useBoard';

/** The server answers in UTC, but takes a time only with the offset of the task's own timezone. */
const inZone = (value: string | null, zone: string) =>
  value ? timestampInZone(value, zone) : null;
export type Times = { date: string; start: string | null; end: string | null };
/** `undefined` means nothing was sent, because this task is already being saved. */
export type Result = { ok: true; item?: PlanItem } | { ok: false; message: string } | undefined;

const words: Partial<Record<PlanningFailureKind, string>> = {
  offline: 'No signal, so nothing changed. Try again when you’re connected.',
  conflict: 'That changed somewhere else. This is the newest.',
  ambiguous: 'I’m not sure that was saved. This is what is really there.',
  notFound: 'That is already gone.',
  rateLimited: 'That was a lot at once. Wait a moment and try again.',
};
const OTHERWISE = 'That didn’t save. Please try again.';

/**
 * Every change to a task from Today. A tap is shown at once, on top of the server's answer, and
 * taken back if the save fails. Nothing is stored on the phone and nothing is sent twice.
 */
export function useBoardActions(confirmed: TodayBoard | undefined, zone: string, offline: boolean) {
  const planning = usePlanning();
  const client = useQueryClient();
  const [pending, setPending] = useState<readonly { key: number; change: BoardChange }[]>([]);
  const count = useRef(0);
  const saving = useRef(new Set<string>());
  const latest = useRef({ planning, offline, zone });
  latest.current = { planning, offline, zone };

  const board = useMemo(
    () => confirmed && pending.reduce((all, { change }) => changeBoard(all, change), confirmed),
    [confirmed, pending],
  );

  const send = useCallback(
    async (
      id: string,
      guess: BoardChange | undefined,
      call: () => Promise<PlanItem | void>,
    ): Promise<Result> => {
      const { planning: scope, zone: timezone } = latest.current;
      if (saving.current.has(id)) return undefined;
      if (latest.current.offline) return { ok: false, message: words.offline! };
      saving.current.add(id);
      count.current += 1;
      const key = count.current;
      if (guess) setPending((all) => [...all, { key, change: guess }]);
      const drop = () => setPending((all) => all.filter((one) => one.key !== key));
      const today = { queryKey: [...planningKeys.account(scope.account), 'today'] };
      try {
        const saved = await call();
        if (!scope.current()) return undefined;
        // A read that started before this save must not put the old answer back.
        await client.cancelQueries(today);
        client.setQueryData<TodayBoard>(
          boardKey(scope.account, timezone),
          (old) =>
            old && changeBoard(old, saved ? { type: 'put', item: saved } : { type: 'gone', id }),
        );
        const item = planningKeys.item(scope.account, saved ? saved.id : id);
        if (saved) client.setQueryData(item, saved);
        else client.removeQueries({ queryKey: item });
        drop();
        void client.resetQueries({ queryKey: [...planningKeys.account(scope.account), 'plan'] });
        void client.invalidateQueries(today);
        return { ok: true, item: saved ?? undefined };
      } catch (error) {
        drop();
        if (!scope.current()) return undefined;
        void client.invalidateQueries(today);
        await scope.recover(error);
        return { ok: false, message: words[mapPlanningFailure(error).kind] ?? OTHERWISE };
      } finally {
        saving.current.delete(id);
      }
    },
    [client],
  );

  const api = () => {
    const scope = latest.current.planning;
    if (!scope.current()) throw new ApiError('cancelled', 'Planning access changed.');
    return { service: scope.service, credential: scope.credential() };
  };

  /** `at` only corrects the past: about when it was really done. */
  const complete = (item: PlanItem, at?: string) =>
    send(
      item.id,
      {
        type: 'put',
        item: { ...item, completed_at: at ?? new Date().toISOString(), is_priority: false },
      },
      async () =>
        api().service.complete(
          api().credential,
          item.id,
          item.version,
          ...(at ? ([at] as const) : []),
        ),
    );
  /** Brings a finished task back. `priority` is what it was before Done took it away. */
  const reopen = (item: PlanItem, priority = false) =>
    send(
      item.id,
      { type: 'put', item: { ...item, completed_at: null, is_priority: priority } },
      async () =>
        api().service.reopen(api().credential, item.id, {
          expected_version: item.version,
          is_priority: priority,
        }),
    );
  const move = (item: PlanItem, to: Times, timezone = item.timezone) =>
    send(
      item.id,
      {
        type: 'put',
        item: {
          ...item,
          scheduled_for_date: to.date,
          timezone,
          scheduled_start_at: to.start,
          scheduled_end_at: to.end,
        },
      },
      async () =>
        api().service.update(api().credential, item.id, {
          expected_version: item.version,
          scheduled_for_date: to.date,
          timezone,
          scheduled_start_at: inZone(to.start, timezone),
          scheduled_end_at: inZone(to.end, timezone),
        }),
    );
  const remove = (item: PlanItem) =>
    send(item.id, { type: 'gone', id: item.id }, async () =>
      api().service.remove(api().credential, item),
    );
  const create = (body: CreatePlanItem) => {
    const key = creationKey();
    return send(key, undefined, async () =>
      api().service.create(api().credential, body, key, { entrySource: 'manual' }),
    );
  };
  /** Undo for a deleted task: the same words, date and times, as a new task. */
  const restore = async (item: PlanItem): Promise<Result> => {
    const made = await create({
      title: item.title,
      scheduled_for_date: item.scheduled_for_date,
      timezone: item.timezone,
      scheduled_start_at: inZone(item.scheduled_start_at, item.timezone),
      scheduled_end_at: inZone(item.scheduled_end_at, item.timezone),
      is_priority: item.is_priority,
    });
    return made?.ok && made.item && item.completed_at ? complete(made.item) : made;
  };

  return { board, complete, reopen, move, remove, create, restore };
}
export type BoardActions = ReturnType<typeof useBoardActions>;
