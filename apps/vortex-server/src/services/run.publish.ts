import { z } from 'zod';
import { publicProcedure } from '../utils/trpc';
import { getRunService } from './run.service';
import { EventEmitter } from 'events';

/**
 * Subscribe to output events for a specific runId.
 * Returns an unsubscribe function.
 */
export function subscribeToRun(runId: number, onEvent: (event: any) => void): () => void {
  const emitter = getRunService()['runEventEmitters'].get(runId) as EventEmitter | undefined;
  if (!emitter) {
    // Optionally, you could throw or just no-op
    return () => {};
  }
  const handler = (event: any) => onEvent(event);
  emitter.on('output', handler);
  emitter.on('status', handler);
  emitter.on('error', handler);
  emitter.on('completed', handler);
  return () => {
    emitter.off('output', handler);
    emitter.off('status', handler);
    emitter.off('error', handler);
    emitter.off('completed', handler);
  };
}

// Schema for Run entity
const runSchema = z.object({
  id: z.number(),
  sourceType: z.enum(['task', 'viz']),
  sourceId: z.number(),
  status: z.enum(['running', 'completed', 'error', 'cancelled']),
  startTime: z.date(),
  endTime: z.date().nullable(),
  exitCode: z.number().nullable(),
  stdoutPath: z.string().nullable(),
  stderrPath: z.string().nullable(),
  scriptPath: z.string().nullable(),
  errorMessage: z.string().nullable(),
  metadata: z.record(z.any()).nullable(),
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
};
