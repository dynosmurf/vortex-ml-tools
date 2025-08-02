import express, { Application, Request, Response, NextFunction } from 'express';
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
    onError: ({ error, path, type }) => {
      // Log tRPC errors at the Express level as well
      console.error(`🚨 Express-level tRPC error on ${type} ${path}:`);
      console.error('📝 Error:', error.message);
      console.error('🔍 Stack:', error.stack);
    },
  })
);

// health check
app.get('/health', (req, res) => {
  res.send('OK');
});

// Global error handler for Express
app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('🔥 Express Global Error Handler:');
  console.error('📍 URL:', req.url);
  console.error('🔧 Method:', req.method);
  console.error('📝 Error:', error.message);
  console.error('🔍 Stack:', error.stack);
  
  // Don't send error details in production
  const isDevelopment = process.env.NODE_ENV !== 'production';
  
  res.status(500).json({
    error: 'Internal Server Error',
    message: isDevelopment ? error.message : 'Something went wrong',
    ...(isDevelopment && { stack: error.stack }),
  });
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('🚨 Unhandled Promise Rejection:');
  console.error('📝 Reason:', reason);
  console.error('🔍 Promise:', promise);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('🚨 Uncaught Exception:');
  console.error('📝 Error:', error.message);
  console.error('🔍 Stack:', error.stack);
  process.exit(1);
});
