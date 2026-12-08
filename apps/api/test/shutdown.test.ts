import { EventEmitter } from 'node:events';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/server';
import { closeOnSignal } from '../src/shutdown';

describe('closeOnSignal', () => {
  let app: FastifyInstance;
  let signals: EventEmitter;
  let closed: boolean;

  beforeEach(async () => {
    app = await buildServer({ logLevel: 'silent' });
    closed = false;
    app.addHook('onClose', () => {
      closed = true;
    });
    signals = new EventEmitter();
    closeOnSignal(app, signals);
  });

  afterEach(async () => {
    await app.close();
  });

  it.each(['SIGINT', 'SIGTERM'])('closes the server on %s', async (signal) => {
    signals.emit(signal);

    await vi.waitFor(() => {
      expect(closed).toBe(true);
    });
  });

  // With no listener left, Node's own handling takes over and ends the process.
  it('stops listening for a signal after the first one', () => {
    signals.emit('SIGINT');

    const remaining = signals.listenerCount('SIGINT');

    expect(remaining).toBe(0);
  });
});
