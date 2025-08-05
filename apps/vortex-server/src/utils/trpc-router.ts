import { router, publicProcedure } from './trpc';
import { messageService } from '../services/message.service';
import { pythonCodeService } from '../services/python-code.service';
import { rawDatasetServiceTrpc } from '../services/raw-dataset.service';
import { datasetTaskServiceTrpc } from '../services/dataset-task.service';
import { visualizationService } from '../services/visualization.service';

export const appRouter = router({
  messageService,
  pythonCodeService,
  rawDatasetService: rawDatasetServiceTrpc,
  datasetTaskService: datasetTaskServiceTrpc,
  visualizationService,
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
