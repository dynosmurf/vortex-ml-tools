import { z } from 'zod';
import { observable } from '@trpc/server/observable';
import { publicProcedure } from '../utils/trpc';
import { getTaskService } from './task.service';
import { taskEventEmitter } from '../utils/event-emitter';
import { subscribeToRun } from './run.publish';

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
  description: z.string(),
  script: z.string(),
  tags: z.array(z.string()),
  status: z.enum(['draft', 'executing', 'completed', 'error', 'frozen']),
  error: z.string().nullable(),
  executionOutput: z.array(z.string()).nullable(),
  version: z.number(),
  frozenFromTaskId: z.number().nullable(),
  inputDatasets: z.array(inputDatasetDependencySchema).nullable(),
  rerunAutomatically: z.boolean(),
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
  // Subscription for real-time run output updates
  onRunOutput: publicProcedure
    .input(z.object({ runId: z.number() }))
    .subscription(({ input }) => {
      return observable<{
        type: 'status' | 'output' | 'error' | 'completed';
        data: any;
        timestamp: Date;
      }>(emit => {
        const unsubscribe = subscribeToRun(input.runId, (event: { type: 'status' | 'output' | 'error' | 'completed'; data: any; timestamp: Date }) => {
          emit.next(event);
        });
        return () => {
          unsubscribe();
        };
      });
    }),

  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await getTaskService().delete(input.id);
      return { success: true };
    }),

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

  // Subscription for real-time execution updates
  onExecutionUpdate: publicProcedure
    .input(z.object({ taskId: z.number() }))
    .subscription(({ input }) => {
      console.log(`🔔 New subscription for dataset task ${input.taskId}`);

      return observable<{
        type: 'status' | 'output' | 'error' | 'completed';
        data: {
          status?: 'executing' | 'completed' | 'error';
          output?: string;
          error?: string;
        };
        timestamp: Date;
      }>(emit => {
        console.log(`📡 Setting up observer for dataset task ${input.taskId}`);

        const unsubscribe = taskEventEmitter.subscribeToTask(
          input.taskId,
          event => {
            console.log(
              `📨 Emitting event for dataset task ${input.taskId}:`,
              event.type
            );
            emit.next({
              type: event.type,
              data: event.data,
              timestamp: event.timestamp,
            });
          }
        );

        return () => {
          console.log(`🔕 Unsubscribing from dataset task ${input.taskId}`);
          unsubscribe();
        };
      });
    }),
};
