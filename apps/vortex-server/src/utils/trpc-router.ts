import { router } from './trpc';
import { pythonCodeService } from '../services/python-code.service';
import { datasetServiceTrpc } from '../services/dataset.publish';
import { taskServiceTrpc } from '../services/task.publish';
import { vizServiceTrpc } from '../services/viz.publish';
import { runServiceTrpc } from '../services/run.publish';

export const appRouter = router({
  pythonCodeService,
  datasetService: datasetServiceTrpc,
  taskService: taskServiceTrpc,
  vizService: vizServiceTrpc,
  runService: runServiceTrpc,
});

// Export the router's type signature (for client-side inference)
export type AppRouter = typeof appRouter;
