import { router } from './trpc';
import { datasetServiceTrpc } from '../services/dataset.publish';
import { taskServiceTrpc } from '../services/task.publish';
import { runServiceTrpc } from '../services/run.publish';

export const appRouter = router({
  datasetService: datasetServiceTrpc,
  taskService: taskServiceTrpc,
  runService: runServiceTrpc,
});

// Export the router's type signature (for client-side inference)
export type AppRouter = typeof appRouter;
