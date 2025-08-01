import * as trpcNext from '@trpc/server/adapters/next';
import { verifyJwt } from './jwt.ts';

export async function createContext({
  req,
  res,
}: trpcNext.CreateNextContextOptions) {
  // Create your context based on the request object
  // Will be available as `ctx` in all your resolvers
  // This is just an example of something you might want to do in your ctx fn
  async function getUserFromHeader() {
    if (req.headers.authorization) {
      const token = req.headers.authorization;
      const decoded = await verifyJwt(token);
      return decoded.userId;
    }
    return null;
  }
  try {
    const userId = await getUserFromHeader();
    return {
      userId,
    };
  } catch (e) {
    console.error(e);
    return {};
  }
}
export type Context = Awaited<ReturnType<typeof createContext>>;
