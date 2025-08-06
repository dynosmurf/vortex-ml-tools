import { z } from 'zod';
import { observable } from '@trpc/server/observable';
import { publicProcedure } from '../utils/trpc';
import { getRunService } from './run.service';

/**
 * Subscribe to run execution events for a specific runId.
 * Returns an unsubscribe function.
 */
export function subscribeToRunEvents(runId: number, onEvent: (event: any) => void): () => void {
  const runService = getRunService();
  const runEventEmitter = runService.getRunEventEmitter();
  const outputEventEmitter = runService.getOutputEventEmitter();

  const runHandler = (event: any) => {
    // Filter events for this specific run
    if (event.payload.run && event.payload.run.id === runId) {
      onEvent(event);
    }
  };

  const outputHandler = (event: any) => {
    // Filter events for this specific run
    if (event.runId === runId) {
      onEvent(event);
    }
  };

  // Subscribe to run events
  runEventEmitter.on('run.created', runHandler);
  runEventEmitter.on('run.updated', runHandler);
  runEventEmitter.on('run.execution_start', runHandler);
  runEventEmitter.on('run.execution_finish', runHandler);

  // Subscribe to output events
  outputEventEmitter.on('run.output.stdout', outputHandler);
  outputEventEmitter.on('run.output.stderr', outputHandler);
  outputEventEmitter.on('run.output.status', outputHandler);

  return () => {
    // Unsubscribe from run events
    runEventEmitter.off('run.created', runHandler);
    runEventEmitter.off('run.updated', runHandler);
    runEventEmitter.off('run.execution_start', runHandler);
    runEventEmitter.off('run.execution_finish', runHandler);

    // Unsubscribe from output events
    outputEventEmitter.off('run.output.stdout', outputHandler);
    outputEventEmitter.off('run.output.stderr', outputHandler);
    outputEventEmitter.off('run.output.status', outputHandler);
  };
}

// Schema for Run entity
const runSchema = z.object({
  id: z.number(),
  sourceType: z.enum(['task', 'viz']),
  sourceId: z.number(),
  taskVersion: z.number().nullable(),
  status: z.enum(['idle', 'running', 'completed', 'error', 'cancelled']),
  startTime: z.date(),
  endTime: z.date().nullable(),
  exitCode: z.number().nullable(),
  stdoutPath: z.string().nullable(),
  stderrPath: z.string().nullable(),
  scriptPath: z.string().nullable(),
  errorMessage: z.string().nullable(),
  metadata: z.record(z.any()).nullable(),
  result: z.record(z.any()).nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// tRPC procedures for run management
export const runServiceTrpc = {
  // Get runs for a specific source (task or viz)
  getRunsForSource: publicProcedure
    .input(z.object({
      sourceType: z.enum(['task', 'viz']),
      sourceId: z.number(),
    }))
    .output(z.array(runSchema))
    .query(async ({ input }) => {
      return getRunService().findBySource(input.sourceType, input.sourceId);
    }),

  // Get runs for all versions of a task by task name
  getRunsForTaskName: publicProcedure
    .input(z.object({
      taskName: z.string(),
    }))
    .output(z.array(runSchema))
    .query(async ({ input }) => {
      return getRunService().findByTaskName(input.taskName);
    }),

  // Get the latest run for a specific source
  getLatestRun: publicProcedure
    .input(z.object({
      sourceType: z.enum(['task', 'viz']),
      sourceId: z.number(),
    }))
    .output(runSchema.nullable())
    .query(async ({ input }) => {
      const runs = await getRunService().findBySource(input.sourceType, input.sourceId);
      return runs.length > 0 ? runs[0] : null; // Runs are ordered by startTime DESC
    }),

  // Get run by ID
  getRunById: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(runSchema.nullable())
    .query(async ({ input }) => {
      return getRunService().findById(input.id);
    }),

  // Read stdout content for a run
  getRunStdout: publicProcedure
    .input(z.object({ runId: z.number() }))
    .output(z.string().nullable())
    .query(async ({ input }) => {
      return getRunService().readStdout(input.runId);
    }),

  // Read stderr content for a run
  getRunStderr: publicProcedure
    .input(z.object({ runId: z.number() }))
    .output(z.string().nullable())
    .query(async ({ input }) => {
      return getRunService().readStderr(input.runId);
    }),

  // Get combined output (stdout + stderr) for a run
  getRunOutput: publicProcedure
    .input(z.object({ runId: z.number() }))
    .output(z.object({
      stdout: z.string().nullable(),
      stderr: z.string().nullable(),
      combined: z.array(z.string()),
    }))
    .query(async ({ input }) => {
      const stdout = await getRunService().readStdout(input.runId);
      const stderr = await getRunService().readStderr(input.runId);

      // Combine and format output similar to how the frontend displays it
      const combined: string[] = [];
      if (stdout) {
        combined.push(...stdout.split('\n').filter(line => line.trim().length > 0));
      }
      if (stderr) {
        combined.push(...stderr.split('\n').filter(line => line.trim().length > 0).map(line => `[ERROR] ${line}`));
      }

      return {
        stdout,
        stderr,
        combined,
      };
    }),

  // Subscription for real-time run execution updates
  onRunUpdate: publicProcedure
    .input(z.object({ runId: z.number() }))
    .subscription(({ input }) => {
      console.log(`🔔 New subscription for run ${input.runId}`);

      return observable<{
        type: 'run_event' | 'output' | 'status' | 'error';
        eventType: string;
        data: any;
        timestamp: string;
      }>(emit => {
        console.log(`📡 Setting up observer for run ${input.runId}`);

        const unsubscribe = subscribeToRunEvents(
          input.runId,
          event => {
            console.log(`📡 Run ${input.runId} event:`, event.eventType);
            
            // Determine the type of event and format the response
            let type: 'run_event' | 'output' | 'status' | 'error' = 'run_event';
            
            if (event.eventType?.includes('output.stdout') || event.eventType?.includes('output.stderr')) {
              type = 'output';
            } else if (event.eventType?.includes('output.status')) {
              type = 'status';
            } else if (event.eventType?.includes('error') || event.payload?.error) {
              type = 'error';
            }

            emit.next({
              type,
              eventType: event.eventType,
              data: event.payload,
              timestamp: event.timestamp || new Date().toISOString(),
            });
          }
        );

        return () => {
          console.log(`🔴 Cleaning up subscription for run ${input.runId}`);
          unsubscribe();
        };
      });
    }),
};
