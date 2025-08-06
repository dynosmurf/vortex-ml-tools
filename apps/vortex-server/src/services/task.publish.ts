import { z } from 'zod';
import { publicProcedure } from '../utils/trpc';
import { getTaskService } from './task.service';
import { observable } from '@trpc/server/observable';

// Import the run schema from run.publish
const runSchema = z.object({
  id: z.number(),
  sourceType: z.enum(['task', 'viz']),
  sourceId: z.number(),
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

// tRPC procedures

const datasetSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string(),
  tags: z.array(z.string()),
  status: z.enum(['completed', 'error']),
  error: z.string().nullable(),
  metadata: z.record(z.any()).nullable(),
  schema: z.record(z.any()).nullable(),
  format: z.string().nullable(),
  filePath: z.string(),
  executionTime: z.number().nullable(),
  fileSize: z.number().nullable(),
  sourceTaskId: z.number(),
  version: z.number(),
  previousDatasetId: z.number().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

const inputColumnSpecSchema = z.object({
  name: z.string(),
  type: z.enum(['string', 'number', 'boolean', 'date']),
  required: z.boolean(),
  description: z.string().optional(),
});

const inputDatasetDependencySchema = z.object({
  datasetId: z.number(),
  datasetName: z.string().optional(),
  version: z.number().optional(),
  requiredColumns: z.array(inputColumnSpecSchema).optional(),
});

const taskSchema = z.object({
  id: z.number(),
  name: z.string(),
  type: z.enum(['task', 'viz']),
  description: z.string(),
  script: z.string(),
  tags: z.array(z.string()),
  status: z.enum(['draft', 'executing', 'completed', 'error', 'frozen']),
  error: z.string().nullable(),
  version: z.number(),
  frozenFromTaskId: z.number().nullable(),
  inputDatasets: z.array(inputDatasetDependencySchema).nullable(),
  rerunAutomatically: z.boolean(),
  latestRun: runSchema.nullable(),
  generatedDatasets: z.array(datasetSchema),
  createdAt: z.date(),
  updatedAt: z.date(),
});

const createUpdateResultSchema = taskSchema;

export const taskServiceTrpc = {
  list: publicProcedure
    .input(z.object({}).optional())
    .output(z.array(taskSchema))
    .query(async () => getTaskService().listAll()),

  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(taskSchema.nullable())
    .query(async ({ input }) => getTaskService().findById(input.id)),

  create: publicProcedure
    .input(
      z.object({
        name: z.string().min(1),
        type: z.enum(['task', 'viz']).default('task'),
        description: z.string(),
        script: z.string().min(1),
        tags: z.array(z.string()).default([]),
        inputDatasets: z
          .array(
            z.object({
              datasetId: z.number(),
              datasetName: z.string().optional(),
              version: z.number().optional(),
              requiredColumns: z
                .array(
                  z.object({
                    name: z.string(),
                    type: z.enum(['string', 'number', 'boolean', 'date']),
                    required: z.boolean(),
                    description: z.string().optional(),
                  })
                )
                .optional(),
            })
          )
          .optional(),
        rerunAutomatically: z.boolean().optional(),
      })
    )
    .output(createUpdateResultSchema)
    .mutation(async ({ input }) => getTaskService().create(input)),

  update: publicProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().optional(),
        type: z.enum(['task', 'viz']).optional(),
        description: z.string().optional(),
        script: z.string().optional(),
        tags: z.array(z.string()).default([]),
        inputDatasets: z
          .array(
            z.object({
              datasetId: z.number(),
              datasetName: z.string().optional(),
              version: z.number().optional(),
              requiredColumns: z
                .array(
                  z.object({
                    name: z.string(),
                    type: z.enum(['string', 'number', 'boolean', 'date']),
                    required: z.boolean(),
                    description: z.string().optional(),
                  })
                )
                .optional(),
            })
          )
          .optional(),
        rerunAutomatically: z.boolean().optional(),
      })
    )
    .output(createUpdateResultSchema)
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      return getTaskService().update(id, data);
    }),

  execute: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(
      z.object({
        success: z.boolean(),
        runId: z.number(),
        message: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      // Use TaskService to execute the task properly
      const run = await getTaskService().execute(input.id);
      return {
        success: true,
        runId: run.id,
        message: `Run ${run.id} started for task ${input.id}`,
      };
    }),

  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await getTaskService().delete(input.id);
      return { success: true };
    }),

    /*
  createNewVersion: publicProcedure
    .input(
      z.object({
        frozenTaskId: z.number(),
        updates: z
          .object({
            name: z.string().optional(),
            description: z.string().optional(),
            script: z.string().optional(),
            tags: z.array(z.string()).default([]),
            inputDatasets: z
              .array(
                z.object({
                  datasetId: z.number(),
                  datasetName: z.string().optional(),
                  version: z.number().optional(),
                  requiredColumns: z
                    .array(
                      z.object({
                        name: z.string(),
                        type: z.enum(['string', 'number', 'boolean', 'date']),
                        required: z.boolean(),
                        description: z.string().optional(),
                      })
                    )
                    .optional(),
                })
              )
              .optional(),
            rerunAutomatically: z.boolean().optional(),
          })
          .optional(),
      })
    )
    .output(createUpdateResultSchema)
    .mutation(async ({ input }) => {
      const frozenTask = await getTaskService().findById(input.frozenTaskId);
      if (!frozenTask) {
        throw new Error('Frozen task not found');
      }
      if (frozenTask.status !== 'frozen') {
        throw new Error('Can only create new version from frozen tasks');
      }
      return getTaskService().createNewVersion(frozenTask);
    }),
    */

  getVizHtml: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(z.string())
    .query(async ({ input }) => getTaskService().getVizHtml(input.id)),

  // WebSocket subscriptions for real-time updates
  onTaskCreate: publicProcedure
    .subscription(() => {
      return observable<{
        eventType: string;
        timestamp: string;
        version: number;
        payload: { task: any };
      }>((emit) => {
        const taskService = getTaskService();
        const eventEmitter = taskService.getEventEmitter();

        const handleCreate = (event: any) => {
          emit.next(event);
        };

        eventEmitter.on('task.created', handleCreate);

        return () => {
          eventEmitter.off('task.created', handleCreate);
        };
      });
    }),

  onTaskUpdate: publicProcedure
    .subscription(() => {
      return observable<{
        eventType: string;
        timestamp: string;
        version: number;
        payload: { task: any };
      }>((emit) => {
        const taskService = getTaskService();
        const eventEmitter = taskService.getEventEmitter();

        const handleUpdate = (event: any) => {
          emit.next(event);
        };

        eventEmitter.on('task.updated', handleUpdate);

        return () => {
          eventEmitter.off('task.updated', handleUpdate);
        };
      });
    }),

  onTaskDelete: publicProcedure
    .subscription(() => {
      return observable<{
        eventType: string;
        timestamp: string;
        version: number;
        payload: { task: any };
      }>((emit) => {
        const taskService = getTaskService();
        const eventEmitter = taskService.getEventEmitter();

        const handleDelete = (event: any) => {
          emit.next(event);
        };

        eventEmitter.on('task.deleted', handleDelete);

        return () => {
          eventEmitter.off('task.deleted', handleDelete);
        };
      });
    }),
};
