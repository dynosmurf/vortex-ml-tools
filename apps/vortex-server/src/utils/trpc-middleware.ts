import { TRPCError } from '@trpc/server';
import { t } from './trpc-backend';

export const isAuthed = t.middleware(opts => {
  const { ctx, next } = opts;
  if (!ctx.userId) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }

  return next({
    ctx: {
      ...ctx,
      userId: ctx.userId, // `user` is now non-nullable
    },
  });
});
