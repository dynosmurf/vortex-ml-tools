import superjson from 'superjson';
import { t } from './trpc-backend.ts';

export const transformer = superjson;

/**
 * Error logging middleware
 */
const loggingMiddleware = t.middleware(async ({ path, type, next }) => {
  const start = Date.now();

  try {
    const result = await next();

    return result;
  } catch (error) {
    const durationMs = Date.now() - start;
    const now = new Date().toISOString();

    // Log all errors from service methods
    console.error(`[ERROR][${now}] type:${type} path:${path} duration:${durationMs}ms`);
    console.error(`[ERROR][${now}] details:`, error);

    if (error instanceof Error) {
      console.error(`[ERROR][${now}] message:`, error.message);
      console.error(`[ERROR][${now}] trace:`, error.stack);
    }

    // Re-throw the error so it gets handled by TRPC
    throw error;
  }
});

/**
 * Export reusable router and procedure helpers
 * that can be used throughout the router
 */
export const router = t.router;
export const publicProcedure = t.procedure.use(loggingMiddleware);
