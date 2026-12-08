/** Runs a task when its turn comes, and settles with whatever the task settles with. */
export type TaskQueue = <T>(task: () => Promise<T>) => Promise<T>;

/**
 * A queue that runs its tasks one at a time, in the order they were given. Each starts only after the one
 * before it has finished, whether that one succeeded or failed.
 */
export function createTaskQueue(): TaskQueue {
  let last: Promise<unknown> = Promise.resolve();

  return (task) => {
    const result = last.then(task);
    // The next task waits for this one but must not inherit its failure. The caller still gets the error,
    // through `result`.
    last = result.catch(() => undefined);
    return result;
  };
}
