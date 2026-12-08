import { describe, expect, it } from 'vitest';
import { createTaskQueue } from '../src/task-queue';

/** A promise the test completes itself, like a `TaskCompletionSource`. */
function makeGate() {
  // Replaced at once: a promise runs this callback before the constructor returns.
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open, opened };
}

describe('createTaskQueue', () => {
  it('starts a task only after the one before it has finished', async () => {
    const queue = createTaskQueue();
    const events: string[] = [];
    const firstStarted = makeGate();
    const firstMayFinish = makeGate();

    const first = queue(async () => {
      events.push('first started');
      firstStarted.open();
      await firstMayFinish.opened;
      events.push('first finished');
    });
    const second = queue(() => {
      events.push('second started');
      return Promise.resolve();
    });
    await firstStarted.opened;
    const whileFirstRuns = [...events];
    firstMayFinish.open();
    await Promise.all([first, second]);

    expect(whileFirstRuns).toEqual(['first started']);
    expect(events).toEqual(['first started', 'first finished', 'second started']);
  });

  it('still runs a task added after another has failed', async () => {
    const queue = createTaskQueue();

    const failed = queue(() => Promise.reject(new Error('boom')));
    await expect(failed).rejects.toThrow('boom');
    const result = await queue(() => Promise.resolve('ran'));

    expect(result).toBe('ran');
  });

  it('gives each caller the result or error of its own task', async () => {
    const queue = createTaskQueue();
    const failure = new Error('boom');

    const outcomes = await Promise.allSettled([
      queue(() => Promise.resolve('first')),
      queue(() => Promise.reject(failure)),
      queue(() => Promise.resolve(3)),
    ]);

    expect(outcomes).toEqual([
      { status: 'fulfilled', value: 'first' },
      { status: 'rejected', reason: failure },
      { status: 'fulfilled', value: 3 },
    ]);
  });
});
