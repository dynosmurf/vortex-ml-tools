import { AppDataSource } from '../data-source';
import { RawDataset } from '../entities/raw-dataset.entity';
import { DatasetGenerationTask } from '../entities/dataset-generation-task.entity';
import { FeatureTask } from '../entities/feature-task.entity';
import { FinalizeTask } from '../entities/finalize-task.entity';
import { promises as fs } from 'fs';
import { z } from 'zod';
import { publicProcedure } from '../utils/trpc';

export class RawDatasetService {
  private repository = AppDataSource.getRepository(RawDataset);

  private async loadSourceTask(dataset: RawDataset): Promise<void> {
    try {
      if (!dataset.sourceTaskId || !dataset.sourceType) {
        return;
      }

      let sourceTask;
      switch (dataset.sourceType) {
        case 'generation':
          sourceTask = await AppDataSource.getRepository(
            DatasetGenerationTask
          ).findOne({
            where: { id: dataset.sourceTaskId },
          });
          break;
        case 'feature':
          sourceTask = await AppDataSource.getRepository(FeatureTask).findOne({
            where: { id: dataset.sourceTaskId },
          });
          break;
        case 'finalize':
          sourceTask = await AppDataSource.getRepository(FinalizeTask).findOne({
            where: { id: dataset.sourceTaskId },
          });
          break;
      }

      // Assign the loaded task to the sourceTask property
      if (sourceTask) {
        (dataset as any).sourceTask = sourceTask;
      }
    } catch (error) {
      console.error(
        `[RawDatasetService] Error loading source task for dataset ${dataset.id}:`,
        error
      );
    }
  }

  async findAll(): Promise<RawDataset[]> {
    try {
      console.log('[RawDatasetService] Finding all datasets');
      const datasets = await this.repository.find({
        order: { createdAt: 'DESC' },
      });

      // Load source tasks dynamically based on sourceType
      for (const dataset of datasets) {
        await this.loadSourceTask(dataset);
      }

      return datasets;
    } catch (error) {
      console.error('[RawDatasetService] Error in findAll:', error);
      throw error;
    }
  }

  async findBySourceType(
    sourceType: 'generation' | 'feature' | 'finalize'
  ): Promise<RawDataset[]> {
    try {
      console.log(
        `[RawDatasetService] Finding datasets by sourceType: ${sourceType}`
      );
      const datasets = await this.repository.find({
        where: { sourceType },
        order: { createdAt: 'DESC' },
      });

      // Load source tasks dynamically
      for (const dataset of datasets) {
        await this.loadSourceTask(dataset);
      }

      return datasets;
    } catch (error) {
      console.error(
        `[RawDatasetService] Error in findBySourceType for sourceType ${sourceType}:`,
        error
      );
      throw error;
    }
  }

  async findById(id: number): Promise<RawDataset | null> {
    try {
      console.log(`[RawDatasetService] Finding dataset by id: ${id}`);
      const dataset = await this.repository.findOne({
        where: { id },
      });

      if (dataset) {
        await this.loadSourceTask(dataset);
      }

      return dataset;
    } catch (error) {
      console.error(
        `[RawDatasetService] Error in findById for id ${id}:`,
        error
      );
      throw error;
    }
  }

  async findByTaskId(taskId: number): Promise<RawDataset[]> {
    try {
      console.log(`[RawDatasetService] Finding datasets by task id: ${taskId}`);
      return await this.repository.find({
        where: { sourceTaskId: taskId },
        order: { createdAt: 'DESC' },
        relations: ['sourceTask'],
      });
    } catch (error) {
      console.error(
        `[RawDatasetService] Error in findByTaskId for taskId ${taskId}:`,
        error
      );
      throw error;
    }
  }

  async delete(id: number): Promise<void> {
    try {
      console.log(`[RawDatasetService] Deleting dataset ${id}`);

      const dataset = await this.findById(id);
      if (!dataset) {
        throw new Error('Dataset not found');
      }

      // Delete the file if it exists
      if (dataset.filePath) {
        try {
          await fs.unlink(dataset.filePath);
          console.log(`[RawDatasetService] Deleted file: ${dataset.filePath}`);
        } catch (error) {
          console.warn('Failed to delete dataset file:', error);
        }
      }

      await this.repository.delete(id);
    } catch (error) {
      console.error(`[RawDatasetService] Error in delete for id ${id}:`, error);
      throw error;
    }
  }

  async getDatasetPreview(id: number, lines: number = 10): Promise<any> {
    try {
      console.log(
        `[RawDatasetService] Getting preview for dataset ${id}, lines: ${lines}`
      );

      const dataset = await this.findById(id);
      if (!dataset?.filePath || dataset.status !== 'completed') {
        console.error(
          `[RawDatasetService] Dataset ${id} not found or not completed. Status: ${dataset?.status}`
        );
        throw new Error('Dataset not found or not completed');
      }

      try {
        const content = await fs.readFile(dataset.filePath, 'utf-8');

        if (dataset.format === 'csv') {
          const rows = content.split('\n').slice(0, lines + 1); // +1 for header
          return rows.join('\n');
        } else if (dataset.format === 'json') {
          const data = JSON.parse(content);
          if (Array.isArray(data)) {
            return data.slice(0, lines);
          }
          return data;
        }

        // For other formats, return first N lines as text
        return content.split('\n').slice(0, lines).join('\n');
      } catch (error) {
        console.error(
          `[RawDatasetService] Failed to read dataset file for dataset ${id}:`,
          error
        );
        throw new Error(
          `Failed to read dataset file: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }
    } catch (error) {
      console.error(
        `[RawDatasetService] Error in getDatasetPreview for dataset ${id}:`,
        error
      );
      throw error;
    }
  }
}

export const rawDatasetService = new RawDatasetService();

// tRPC procedures
export const rawDatasetServiceTrpc = {
  list: publicProcedure
    .output(
      z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          tags: z.array(z.string()),
          status: z.enum(['completed', 'error']),
          error: z.string().nullable(),
          metadata: z.record(z.any()).nullable(),
          schema: z.record(z.string()).nullable(),
          format: z.string().nullable(),
          filePath: z.string(),
          executionTime: z.number().nullable(),
          fileSize: z.number().nullable(),
          sourceTaskId: z.number(),
          sourceType: z
            .enum(['generation', 'feature', 'finalize'])
            .default('generation'),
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
    .query(() => rawDatasetService.findAll()),

  listBySourceType: publicProcedure
    .input(
      z.object({ sourceType: z.enum(['generation', 'feature', 'finalize']) })
    )
    .output(
      z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          tags: z.array(z.string()),
          status: z.enum(['completed', 'error']),
          error: z.string().nullable(),
          metadata: z.record(z.any()).nullable(),
          schema: z.record(z.string()).nullable(),
          format: z.string().nullable(),
          filePath: z.string(),
          executionTime: z.number().nullable(),
          fileSize: z.number().nullable(),
          sourceTaskId: z.number(),
          sourceType: z
            .enum(['generation', 'feature', 'finalize'])
            .default('generation'),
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
    .query(async ({ input }) =>
      rawDatasetService.findBySourceType(input.sourceType)
    ),

  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(
      z
        .object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          tags: z.array(z.string()),
          status: z.enum(['completed', 'error']),
          error: z.string().nullable(),
          metadata: z.record(z.any()).nullable(),
          schema: z.record(z.string()).nullable(),
          format: z.string().nullable(),
          filePath: z.string(),
          executionTime: z.number().nullable(),
          fileSize: z.number().nullable(),
          sourceTaskId: z.number(),
          sourceType: z
            .enum(['generation', 'feature', 'finalize'])
            .default('generation'),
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
    .query(async ({ input }) => rawDatasetService.findById(input.id)),

  getByTaskId: publicProcedure
    .input(z.object({ taskId: z.number() }))
    .output(
      z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          tags: z.array(z.string()),
          status: z.enum(['completed', 'error']),
          error: z.string().nullable(),
          metadata: z.record(z.any()).nullable(),
          schema: z.record(z.string()).nullable(),
          format: z.string().nullable(),
          filePath: z.string(),
          executionTime: z.number().nullable(),
          fileSize: z.number().nullable(),
          sourceTaskId: z.number(),
          sourceType: z
            .enum(['generation', 'feature', 'finalize'])
            .default('generation'),
          version: z.number(),
          previousDatasetId: z.number().nullable(),
          createdAt: z.date(),
          updatedAt: z.date(),
        })
      )
    )
    .query(async ({ input }) => rawDatasetService.findByTaskId(input.taskId)),

  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawDatasetService.delete(input.id);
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
      rawDatasetService.getDatasetPreview(input.id, input.lines)
    ),
};
