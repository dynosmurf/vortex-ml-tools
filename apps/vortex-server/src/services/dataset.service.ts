import { DataSource } from 'typeorm';
import { AppDataSource } from '../data-source';
import { Dataset } from '../entities/dataset.entity';
import { Task } from '../entities/task.entity';
import { promises as fs } from 'fs';

export class DatasetService {
  private dataSource: DataSource;

  constructor(dataSource?: DataSource) {
    this.dataSource = dataSource || AppDataSource;
  }

  private get datasetRepository() {
    return this.dataSource.getRepository(Dataset);
  }

  private async loadSourceTask(dataset: Dataset): Promise<void> {
    try {
      if (!dataset.sourceTaskId) {
        return;
      }

      const sourceTask = await this.dataSource.getRepository(Task).findOne({
        where: { id: dataset.sourceTaskId },
      });
      
      if (sourceTask) {
        // Assign basic task info for display purposes
        (dataset as any).sourceTask = {
          id: sourceTask.id,
          name: sourceTask.name,
          version: sourceTask.version,
        };
      }
    } catch (error) {
      console.error(
        `[DatasetService] Error loading source task for dataset ${dataset.id}:`,
        error
      );
    }
  }

  async findAll(): Promise<Dataset[]> {
    try {
      console.log('[DatasetService] Finding all datasets');
      const datasets = await this.datasetRepository.find({
        order: { createdAt: 'DESC' },
      });

      console.log('[DatasetService] Found datasets:', datasets.length);

      // Load source tasks dynamically based on sourceType
      for (const dataset of datasets) {
        await this.loadSourceTask(dataset);
      }

      return datasets;
    } catch (error) {
      console.error('[DatasetService] Error in findAll:', error);
      throw error;
    }
  }


  async findById(id: number): Promise<Dataset | null> {
    try {
      console.log(`[DatasetService] Finding dataset by id: ${id}`);
      const dataset = await this.datasetRepository.findOne({
        where: { id },
      });

      if (dataset) {
        await this.loadSourceTask(dataset);
      }

      return dataset;
    } catch (error) {
      console.error(
        `[DatasetService] Error in findById for id ${id}:`,
        error
      );
      throw error;
    }
  }

  async findByTaskId(taskId: number): Promise<Dataset[]> {
    try {
      console.log(`[DatasetService] Finding datasets by task id: ${taskId}`);
      const datasets = await this.datasetRepository.find({
        where: { sourceTaskId: taskId },
        order: { createdAt: 'DESC' },
      });

      // Load source tasks dynamically
      for (const dataset of datasets) {
        await this.loadSourceTask(dataset);
      }

      return datasets;
    } catch (error) {
      console.error(
        `[DatasetService] Error in findByTaskId for taskId ${taskId}:`,
        error
      );
      throw error;
    }
  }

  async delete(id: number): Promise<void> {
    try {
      console.log(`[DatasetService] Deleting dataset ${id}`);

      const dataset = await this.findById(id);
      if (!dataset) {
        throw new Error('Dataset not found');
      }

      // Delete the file if it exists
      if (dataset.filePath) {
        try {
          await fs.unlink(dataset.filePath);
          console.log(`[DatasetService] Deleted file: ${dataset.filePath}`);
        } catch (error) {
          console.warn('Failed to delete dataset file:', error);
        }
      }

      await this.datasetRepository.delete(id);
    } catch (error) {
      console.error(`[DatasetService] Error in delete for id ${id}:`, error);
      throw error;
    }
  }

  async getDatasetPreview(id: number, lines: number = 10): Promise<any> {
    try {
      console.log(
        `[DatasetService] Getting preview for dataset ${id}, lines: ${lines}`
      );

      const dataset = await this.findById(id);
      if (!dataset?.filePath || dataset.status !== 'completed') {
        console.error(
          `[DatasetService] Dataset ${id} not found or not completed. Status: ${dataset?.status}`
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
          `[DatasetService] Failed to read dataset file for dataset ${id}:`,
          error
        );
        throw new Error(
          `Failed to read dataset file: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }
    } catch (error) {
      console.error(
        `[DatasetService] Error in getDatasetPreview for dataset ${id}:`,
        error
      );
      throw error;
    }
  }
}

let datasetServiceInstance: DatasetService | null = null;
export function getDatasetService(): DatasetService {
  if (!datasetServiceInstance) {
    datasetServiceInstance = new DatasetService();
  }
  return datasetServiceInstance;
}
