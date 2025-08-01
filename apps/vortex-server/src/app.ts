import express, { Application } from 'express';
import cors from 'cors';
import { createExpressMiddleware } from '@trpc/server/adapters/express';
import { appRouter } from './utils/trpc-router.ts';
import { createContext } from './utils/trpc-context.ts';

export const app: Application = express();

// CORS setup
app.use(
  cors({
    origin: '*', // configure properly later
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// JSON parsing middleware
app.use('/trpc', express.json());

// tRPC setup
app.use(
  '/trpc',
  createExpressMiddleware({
    router: appRouter,
    createContext,
  })
);

// health check
app.get('/health', (req, res) => {
  res.send('OK');
});
