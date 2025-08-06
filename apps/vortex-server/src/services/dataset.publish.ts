import { z } from 'zod';
import { publicProcedure } from '../utils/trpc';
import { getDatasetService } from './dataset.service';

// tRPC procedures
export const datasetServiceTrpc = {
  list: publicProcedure
    .output(
      z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          tags: z.array(z.string()).nullable(),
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
          sourceTask: z
            .object({
              id: z.number(),
              name: z.string(),
              version: z.number(),
            })
            .optional(),
          createdAt: z.date(),
          updatedAt: z.date(),
        })
      )
    )
    .query(() => getDatasetService().findAll()),

  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(
      z
        .object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          tags: z.array(z.string()).nullable(),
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
          sourceTask: z
            .object({
              id: z.number(),
              name: z.string(),
              version: z.number(),
            })
            .optional(),
          createdAt: z.date(),
          updatedAt: z.date(),
        })
        .nullable()
    )
    .query(async ({ input }) => getDatasetService().findById(input.id)),

  getByTaskId: publicProcedure
    .input(z.object({ taskId: z.number() }))
    .output(
      z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          tags: z.array(z.string()).nullable(),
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
        })
      )
    )
    .query(async ({ input }) => getDatasetService().findByTaskId(input.taskId)),

  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await getDatasetService().delete(input.id);
      return { success: true };
    }),

  getPreview: publicProcedure
    .input(
      z.object({
        id: z.number(),
        lines: z.number().min(1).max(100).optional(),
      })
    )
    .output(z.any())
    .query(async ({ input }) =>
      getDatasetService().getDatasetPreview(input.id, input.lines)
    ),
};