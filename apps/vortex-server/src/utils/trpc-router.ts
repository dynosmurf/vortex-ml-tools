import { router, publicProcedure } from './trpc';
import { messageService } from '../services/message.service';

export const appRouter = router({
  messageService,
  examples: {
    iterable: publicProcedure.query(async function* () {
      for (let i = 0; i < 3; i++) {
        await new Promise(resolve => setTimeout(resolve, 500));
        yield i;
      }
    }),
  },
});

// Export the router's type signature (for client-side inference)
export type AppRouter = typeof appRouter;
