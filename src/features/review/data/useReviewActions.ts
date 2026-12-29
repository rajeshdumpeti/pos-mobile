import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { useBoardActions, type Result } from '@/features/today/board/data/useBoardActions';
import { isoOf } from '@/features/plan/freeTime';
import { mapPlanningFailure } from '@/features/today/failure';
import { usePlanning } from '@/features/today/PlanningProvider';
import { timestampInZone } from '@/features/today/time';
import type { PlanItem } from '@/features/today/types';
import { waterKeys } from '@/features/water/data/useWater';
import { waterService } from '@/features/water/data/service';
import { endAfter, slotAt, type Idea, type Slot } from '../logic/coach';
import type { ChangeInput, DayChanges, ReviewWeek, WeekChanges } from '../types';
import { reviewService, type ReviewService } from './service';
import { reviewKeys } from './useReviewWeek';

export type Outcome = Result;
const words = {
  offline: 'No signal, so nothing changed. Try again when you’re connected.',
  otherwise: 'That didn’t save. Please try again.',
  half: 'Your plan is changed, but I couldn’t note it in your review.',
};
type Plan = { slot: Slot; title: string };

/**
 * Every change made on Review. Nothing is shown as saved before the server confirms it, and the
 * plan itself is changed with the same calls as on Today.
 */
export function useReviewActions(start: string, zone: string | undefined, offline: boolean) {
  const planning = usePlanning();
  const client = useQueryClient();
  const tasks = useBoardActions(undefined, zone ?? 'unresolved', offline);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const latest = useRef({ planning, offline, zone });
  latest.current = { planning, offline, zone };

  /** One change at a time. A second tap while saving does nothing. */
  const once = useCallback(async (work: () => Promise<Outcome>): Promise<Outcome> => {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    try {
      return await work();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  const save = useCallback(
    async (
      call: (service: ReviewService, credential: string, zone: string) => Promise<ReviewWeek>,
    ): Promise<Outcome> => {
      const { planning: scope, offline: off, zone: at } = latest.current;
      if (off || !at) return { ok: false, message: words.offline };
      try {
        if (!scope.current()) throw new ApiError('cancelled', 'Review access changed.');
        const week = await call(reviewService, scope.credential(), at);
        if (!scope.current()) return undefined;
        const key = reviewKeys.week(scope.account, at, week.week_start);
        // A read that started before this save must not put the old answer back.
        await client.cancelQueries({ queryKey: key });
        client.setQueryData(key, week);
        return { ok: true };
      } catch (error) {
        if (!scope.current()) return undefined;
        await scope.recover(error);
        return {
          ok: false,
          message: mapPlanningFailure(error).kind === 'offline' ? words.offline : words.otherwise,
        };
      }
    },
    [client],
  );
  const refresh = useCallback(
    () => client.invalidateQueries({ queryKey: reviewKeys.all(latest.current.planning.account) }),
    [client],
  );

  const answer = (changes: WeekChanges) =>
    once(() => save((service, token, at) => service.changeWeek(token, start, at, changes)));
  const answerDay = (day: string, changes: DayChanges) =>
    once(() => save((service, token, at) => service.changeDay(token, day, at, changes)));
  const leaveOut = (code: string, isLeftOut: boolean) =>
    once(() => save((service, token, at) => service.leaveOut(token, code, isLeftOut, start, at)));

  /** Puts the change into the plan first. Only then the review says so. */
  const plan = async (idea: Exclude<Idea, { type: 'own' }>, chosen?: Plan) => {
    if (idea.type === 'let_go') {
      const gone = await tasks.remove(idea.item);
      return {
        result: gone,
        change: { kind: 'let_go', title: idea.title } satisfies ChangeInput,
        undo: () => tasks.restore(idea.item),
      };
    }
    const at = zone!;
    const { slot, title } = chosen ?? { slot: idea.slot, title: idea.title };
    const minutes = idea.type === 'move' ? idea.minutes : undefined;
    if (idea.type === 'move') {
      const before = idea.item;
      const moved = await tasks.move(
        before,
        {
          date: slot.date,
          start: slot.start,
          end: slot.start && minutes ? endAfter(slot.start, minutes, at) : null,
        },
        at,
      );
      const item = moved?.ok ? moved.item : undefined;
      return {
        result: moved,
        change: { kind: 'plan', title, plan_item_id: item?.id } satisfies ChangeInput,
        undo: () =>
          tasks.move(
            item!,
            {
              date: before.scheduled_for_date,
              start: before.scheduled_start_at,
              end: before.scheduled_end_at,
            },
            before.timezone,
          ),
      };
    }
    const made = await tasks.create({
      title,
      scheduled_for_date: slot.date,
      timezone: at,
      scheduled_start_at: slot.start,
      scheduled_end_at: null,
      is_priority: false,
    });
    const item = made?.ok ? made.item : undefined;
    return {
      result: made,
      change: { kind: 'plan', title, plan_item_id: item?.id } satisfies ChangeInput,
      undo: () => tasks.remove(item!),
    };
  };

  /** "Yes, plan it". `undo` takes the plan and the answer back. */
  const accept = async (
    idea: Exclude<Idea, { type: 'own' }>,
    chosen: Plan | undefined,
    observation: string | undefined,
  ) => {
    let undo: (() => Promise<Outcome>) | undefined;
    let noted: (() => Promise<Outcome>) | undefined;
    const outcome = await once(async () => {
      const { result, change, undo: back } = await plan(idea, chosen);
      if (!result?.ok) return result;
      undo = () =>
        once(async () => {
          const taken = await back();
          if (!taken?.ok) return taken;
          const cleared = await save((service, token, at) =>
            service.changeWeek(token, start, at, { change: null, is_reviewed: false }),
          );
          void refresh();
          return cleared;
        });
      const note = () =>
        save((service, token, at) =>
          service.changeWeek(token, start, at, { change, observation, is_reviewed: true }),
        );
      const saved = await note();
      void refresh();
      if (saved && !saved.ok) noted = () => once(note);
      return saved?.ok ? result : { ok: false as const, message: words.half };
    });
    return { outcome, undo, noted };
  };
  const noChange = (observation: string | undefined) =>
    answer({ change: { kind: 'none' }, observation, is_reviewed: true });

  /* ---------- corrections ---------- */
  /** `clock` is about when it was done, said by the person. */
  const done = (item: PlanItem, date: string, clock: string) =>
    once(async () => {
      const wanted = slotAt(date, clock, zone!).start;
      // Never before the task existed and never in the future: the server would refuse it.
      const at = Math.min(
        Date.now() - 1_000,
        Math.max(Date.parse(item.created_at) + 1_000, Date.parse(wanted ?? '') || 0),
      );
      const result = await tasks.complete(item, timestampInZone(isoOf(at), zone!));
      void refresh();
      return result;
    });
  const notDone = (item: PlanItem) =>
    once(async () => {
      const result = await tasks.reopen(item);
      void refresh();
      return result;
    });
  /** Glasses of a day that is over. The week is read again from the server. */
  const correctWater = (day: string, count: number) =>
    once(async () => {
      const { planning: scope, offline: off, zone: at } = latest.current;
      if (off || !at) return { ok: false, message: words.offline };
      try {
        const glasses = new Set(Array.from({ length: count }, (_, index) => index + 1));
        await waterService.setDay(scope.credential(), day, glasses, at, true);
        void client.invalidateQueries({ queryKey: waterKeys.all(scope.account) });
        await refresh();
        return { ok: true };
      } catch (error) {
        if (!scope.current()) return undefined;
        await scope.recover(error);
        return {
          ok: false,
          message: mapPlanningFailure(error).kind === 'offline' ? words.offline : words.otherwise,
        };
      }
    });

  return {
    busy,
    answer,
    answerDay,
    leaveOut,
    accept,
    noChange,
    done,
    notDone,
    correctWater,
  };
}
export type ReviewActions = ReturnType<typeof useReviewActions>;
