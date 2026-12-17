/**
 * Track unfinished saves to avoid losing changes when the window closes.
 * Components register save operations and flushers that trigger pending autosaves,
 * and App calls flushAll() before closing the window.
 */

const pending = new Set<Promise<unknown>>();
const flushers = new Set<() => void>();

/** Tracks a save operation until it finishes. */
export function trackSave<T>(promise: Promise<T>): Promise<T> {
  pending.add(promise);
  const forget = () => pending.delete(promise);
  promise.then(forget, forget);
  return promise;
}

/** Registers a function that triggers pending saves immediately. Returns an unregister callback. */
export function registerFlusher(flush: () => void): () => void {
  flushers.add(flush);
  return () => flushers.delete(flush);
}

const unsavedChecks = new Set<() => boolean>();

/**
 * Registers a check that reports changes which could not be saved
 * (a failed save or an editing conflict). Returns an unregister callback.
 */
export function registerUnsavedCheck(check: () => boolean): () => void {
  unsavedChecks.add(check);
  return () => unsavedChecks.delete(check);
}

/**
 * Flushes all pending saves and waits for all in-flight saves to finish.
 * Resolves to false when some changes are still unsaved, so the caller must not discard them silently.
 */
export async function flushAll(): Promise<boolean> {
  flushers.forEach((flush) => flush());
  // Saves can chain further saves (for example, edits made while a save was running).
  while (pending.size > 0) await Promise.allSettled([...pending]);
  return ![...unsavedChecks].some((check) => check());
}
