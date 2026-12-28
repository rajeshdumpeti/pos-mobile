import type { PlanningService } from './service';
import type { PlanItem } from './types';

/** A save the server has confirmed. */
export type SavedItemEvent = { kind: 'create' | 'update' | 'complete' | 'remove'; item: PlanItem };
export type SavedItemListener = (event: SavedItemEvent) => void;

/**
 * The one place that learns about confirmed saves. It wraps create, update and complete on the
 * planning service, so every path (New item, Quick Log, Voice, Do it later and its undo, Plan my
 * day, row complete, detail complete) is covered without a call in any screen.
 *
 * `emit` runs after the server confirmed the save, is never awaited, and cannot change the save:
 * the caller always gets the original result or the original error.
 */
export function withSaveNotifications(
  service: PlanningService,
  emit: SavedItemListener,
): PlanningService {
  const tell = (kind: SavedItemEvent['kind'], item: PlanItem) => {
    try {
      emit({ kind, item });
    } catch {
      /* A listener problem never reaches the save. */
    }
  };
  const wrapped: PlanningService = { ...service };
  if (typeof service.create === 'function') {
    wrapped.create = async (...args) => {
      const item = await service.create(...args);
      tell('create', item);
      return item;
    };
  }
  if (typeof service.update === 'function') {
    wrapped.update = async (...args) => {
      const item = await service.update(...args);
      tell('update', item);
      return item;
    };
  }
  if (typeof service.complete === 'function') {
    wrapped.complete = async (...args) => {
      const item = await service.complete(...args);
      tell('complete', item);
      return item;
    };
  }
  if (typeof service.reopen === 'function') {
    wrapped.reopen = async (...args) => {
      const item = await service.reopen(...args);
      tell('update', item);
      return item;
    };
  }
  if (typeof service.remove === 'function') {
    wrapped.remove = async (credential, item) => {
      await service.remove(credential, item);
      tell('remove', item);
    };
  }
  return wrapped;
}
