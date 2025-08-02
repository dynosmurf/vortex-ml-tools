import superjson from 'superjson';
import { t } from './trpc-backend.ts';

/**
 * If you need to add transformers for special data types like `Temporal.Instant` or `Temporal.Date`, `Decimal.js`, etc you can do so here.
 * Make sure to import this file rather than `superjson` directly.
 * @see https://github.com/blitz-js/superjson#recipes
 */
export const transformer = superjson;

/**
 * Error logging middleware
 */
const loggingMiddleware = t.middleware(async ({ path, type, next }) => {
  const start = Date.now();
  
  try {
    const result = await next();
    const durationMs = Date.now() - start;
    
    // Log successful requests (optional, can be disabled for less noise)
    console.log(`✅ ${type} ${path} - ${durationMs}ms`);
    
    return result;
  } catch (error) {
    const durationMs = Date.now() - start;
    
    // Log all errors from service methods
    console.error(`❌ ${type} ${path} - ${durationMs}ms - ERROR:`);
    console.error('🔍 Error details:', error);
    
    if (error instanceof Error) {
      console.error('📝 Error message:', error.message);
      console.error('🔍 Stack trace:', error.stack);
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
