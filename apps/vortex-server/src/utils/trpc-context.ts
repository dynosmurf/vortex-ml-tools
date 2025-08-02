import * as trpcNext from '@trpc/server/adapters/next';

export async function createContext({
  req,
  res,
}: trpcNext.CreateNextContextOptions) {
  // Simplified context without authentication
  return {
    req,
    res,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
