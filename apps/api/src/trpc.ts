import { createTrpc } from '@kw1/tools-ts/server';
import type { Context } from './context';

export const { router, createCallerFactory, publicProcedure, protectedProcedure, authRouter } =
  createTrpc<Context>();
