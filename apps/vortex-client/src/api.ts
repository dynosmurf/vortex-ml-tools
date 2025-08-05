/**
 * This is the client-side code that uses the inferred types from the server
 */
import { createTRPCClient, createWSClient, httpLink, splitLink, wsLink } from '@trpc/client';

import { QueryClient } from '@tanstack/react-query';
import superjson from 'superjson';

/**
 * We only import the `AppRouter` type from the server - this is not available at runtime
 */
import type { AppRouter } from 'vortex-server/src/utils/trpc-router.ts';

const TOKEN_STORAGE_KEY = 'authToken';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

// authEvents.ts
type Listener = () => void;

const listeners = new Set<Listener>();

export const authEvents = {
  subscribe: (fn: Listener) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  emit: () => {
    for (const fn of listeners) fn();
  },
};

export const saveTokens = (tokens: Tokens) => {
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
  authEvents.emit();
};

export const clearTokens = () => {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  authEvents.emit();
};

// TODO validate token shape
export const getTokens = (): Tokens | undefined => {
  const storedString = localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  try {
    return JSON.parse(storedString);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (e) {
    return undefined;
  }
};

// Create WebSocket client
const wsClient = createWSClient({
  url: 'ws://localhost:3000',
});

// Initialize the tRPC client
export const trpcClient = createTRPCClient<AppRouter>({
  links: [
    // Use WebSocket for subscriptions, HTTP for everything else
    splitLink({
      condition: (op) => op.type === 'subscription',
      true: wsLink({
        client: wsClient,
        transformer: superjson,
      }),
      false: httpLink({
        url: 'http://localhost:3000/trpc',
        transformer: superjson,
      }),
    }),
  ],
});

export const queryClient = new QueryClient();

// Export the client for direct usage
export const trpc = trpcClient;

// Export WebSocket client for cleanup if needed
export { wsClient };
