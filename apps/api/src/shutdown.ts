import type { FastifyInstance } from 'fastify';

const STOP_SIGNALS = ['SIGINT', 'SIGTERM'] as const;

/**
 * Closes the server when the process is asked to stop (Ctrl+C, or a container being stopped), so requests in
 * progress finish and the database is closed. Each signal is handled once: asking again stops at once.
 */
export function closeOnSignal(
  app: Pick<FastifyInstance, 'close' | 'log'>,
  signals: Pick<NodeJS.EventEmitter, 'once'> = process,
): void {
  for (const signal of STOP_SIGNALS) {
    signals.once(signal, () => {
      app.log.info({ signal }, 'Stopping');
      app.close().then(undefined, (error: unknown) => {
        app.log.error({ err: error }, 'Did not stop cleanly');
        process.exitCode = 1;
      });
    });
  }
}
