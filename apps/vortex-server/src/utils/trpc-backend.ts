import { initTRPC } from '@trpc/server';
import { Context } from './trpc-context';
import superjson from 'superjson';

/**
 * Initialization of tRPC backend
 * Should be done only once per backend!
 */
export const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    // Log all server errors to console
    if (error.code === 'INTERNAL_SERVER_ERROR') {
      console.error('[ERROR] TRPC Internal Server Error:');
      console.error('    code:', error.code);
      console.error('    message:', error.message);
      console.error('    stack:', error.cause?.stack || error.stack);
      console.error('    shape:', JSON.stringify(shape, null, 2));
    } else if (error.code !== 'BAD_REQUEST' && error.code !== 'UNAUTHORIZED') {
      // Log other non-client errors
      console.error(`[ERROR] TRPC Error (${error.code}):`, error.message);
      if (error.cause?.stack || error.stack) {
        console.error('    stack:', error.cause?.stack || error.stack);
      }
    }

    return shape;
  },
});
