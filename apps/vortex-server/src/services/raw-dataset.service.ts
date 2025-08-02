import { AppDataSource } from '../data-source';
import { RawDataset } from '../entities/raw-dataset.entity';
import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import { configService } from './config.service';
import { z } from 'zod';
import { publicProcedure } from '../utils/trpc';

export class RawDatasetService {
  private repository = AppDataSource.getRepository(RawDataset);

  /**
   * Validate dataset format against configuration
   */
  private validateDatasetFormat(format: string): boolean {
    const allowedFormats = configService.getDatasetsConfig().allowedFormats;
    return allowedFormats.includes(format.toLowerCase());
  }

  /**
   * Parse file size string to bytes
   */
  private parseFileSize(sizeStr: string): number {
    const units: Record<string, number> = {
      'B': 1,
      'KB': 1024,
      'MB': 1024 * 1024,
      'GB': 1024 * 1024 * 1024,
      'TB': 1024 * 1024 * 1024 * 1024
    };
    
    const match = sizeStr.match(/^(\d+(?:\.\d+)?)\s*(B|KB|MB|GB|TB)$/i);
    if (!match) {
      throw new Error(`Invalid file size format: ${sizeStr}`);
    }
    
    const [, size, unit] = match;
    return parseFloat(size) * units[unit.toUpperCase()];
  }

  /**
   * Check if file size exceeds configured maximum
   */
  private validateFileSize(fileSizeBytes: number): boolean {
    const maxFileSizeStr = configService.getDatasetsConfig().maxFileSize;
    const maxFileSizeBytes = this.parseFileSize(maxFileSizeStr);
    return fileSizeBytes <= maxFileSizeBytes;
  }

  /**
   * Ensure datasets storage directory exists
   */
  private async ensureStorageDirectory(): Promise<void> {
    const storageDir = configService.getDatasetsStorageDirectory();
    try {
      await fs.mkdir(storageDir, { recursive: true });
      console.log(`📁 Datasets storage directory ensured: ${storageDir}`);
    } catch (error) {
      throw new Error(`Failed to create datasets storage directory: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async create(data: {
    name: string;
    description: string;
    script: string;
    tags?: string[];
  }): Promise<RawDataset> {
    const dataset = this.repository.create({
      ...data,
      tags: data.tags || [],
      status: 'pending',
    });
    return await this.repository.save(dataset);
  }

  async findAll(): Promise<RawDataset[]> {
    try {
      console.log('[RawDatasetService] Finding all datasets');
      return await this.repository.find({
        order: { createdAt: 'DESC' },
      });
    } catch (error) {
      console.error('[RawDatasetService] Error in findAll:', error);
      throw error;
    }
  }

  async findById(id: number): Promise<RawDataset | null> {
    try {
      console.log(`[RawDatasetService] Finding dataset by id: ${id}`);
      return await this.repository.findOne({ where: { id } });
    } catch (error) {
      console.error(`[RawDatasetService] Error in findById for id ${id}:`, error);
      throw error;
    }
  }

  async update(
    id: number,
    data: Partial<{
      name: string;
      description: string;
      script: string;
      tags: string[];
    }>
  ): Promise<RawDataset | null> {
    await this.repository.update(id, data);
    return await this.findById(id);
  }

  async delete(id: number): Promise<void> {
    const dataset = await this.findById(id);
    if (dataset?.filePath) {
      try {
        await fs.unlink(dataset.filePath);
      } catch (error) {
        console.warn('Failed to delete dataset file:', error);
      }
    }
    await this.repository.delete(id);
  }

  async execute(id: number): Promise<void> {
    const dataset = await this.findById(id);
    if (!dataset) {
      throw new Error('Dataset not found');
    }

    if (dataset.status === 'generating') {
      throw new Error('Dataset is already being generated');
    }

    // Ensure storage directory exists
    await this.ensureStorageDirectory();

    // Update status to generating
    await this.repository.update(id, {
      status: 'generating',
      error: null,
      executionOutput: null, // Clear previous output
    });

    try {
      const result = await this.executeDatasetScript(dataset);
      
      // Update with success results
      await this.repository.update(id, {
        status: 'completed',
        metadata: result.metadata,
        schema: result.schema,
        format: result.format,
        filePath: result.filePath,
        fileSize: result.fileSize,
        executionTime: result.executionTime,
        error: null,
      });
    } catch (error) {
      // Update with error
      await this.repository.update(id, {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  private async executeDatasetScript(dataset: RawDataset): Promise<{
    metadata: Record<string, any>;
    schema: Record<string, string>;
    format: string;
    filePath: string;
    fileSize: number;
    executionTime: number;
  }> {
    const workingDirectory = configService.getWorkingDirectory();
    const executionTimeout = configService.getExecutionTimeout();
    const datasetsStorageDirectory = configService.getDatasetsStorageDirectory();
    const startTime = Date.now();

    // Create a unique directory for this dataset execution
    const executionId = `${dataset.id}_${Date.now()}`;
    const executionDir = path.join(datasetsStorageDirectory, executionId);
    
    await fs.mkdir(executionDir, { recursive: true });

    // Create the execution script that imports vortex_dataset and runs user code
    const executionScript = `
import sys
import json
import os
from pathlib import Path

# Add the project directory to Python path so we can import vortex_dataset
sys.path.insert(0, '${workingDirectory}')

# Enhanced print function for real-time output tracking
def vortex_print(*args, **kwargs):
    output = ' '.join(str(arg) for arg in args)
    original_print(f"VORTEX_OUTPUT:{output}", flush=True)

# Store original print for system messages
original_print = print

# Replace built-in print with our enhanced version in user code
print = vortex_print

try:
    original_print("VORTEX_STATUS:Importing modules...", flush=True)
    from vortex_dataset import RawDataset
    
    original_print("VORTEX_STATUS:Starting script execution...", flush=True)
    
    # User's script code
    def execute_user_script():
        original_print("VORTEX_STATUS:Executing user script...", flush=True)
        ${dataset.script.split('\n').map(line => '        ' + line).join('\n')}
    
    # Execute the user script
    result = execute_user_script()
    
    original_print("VORTEX_STATUS:Validating result...", flush=True)
    # Validate that result is a RawDataset instance
    if not isinstance(result, RawDataset):
        raise ValueError(f"Script must return a RawDataset instance, got {type(result)}")
    
    original_print("VORTEX_STATUS:Saving dataset...", flush=True)
    # Generate filename based on dataset name and timestamp
    filename = f"{result.name}_${executionId}"
    output_path = Path("${executionDir}") / filename
    
    # Save the data
    actual_file_path = result.save_data(output_path)
    
    original_print("VORTEX_STATUS:Getting file information...", flush=True)
    # Get file size
    file_size = os.path.getsize(actual_file_path)
    
    # Prepare result metadata
    execution_result = {
        "success": True,
        "metadata": result.to_dict(),
        "file_path": actual_file_path,
        "file_size": file_size
    }
    
    original_print("VORTEX_STATUS:Dataset generation completed!", flush=True)
    # Output the result as JSON for the parent process to parse
    original_print("VORTEX_RESULT_START", flush=True)
    original_print(json.dumps(execution_result), flush=True)
    original_print("VORTEX_RESULT_END", flush=True)
    
except Exception as e:
    import traceback
    original_print(f"VORTEX_STATUS:Error occurred: {str(e)}", flush=True)
    error_result = {
        "success": False,
        "error": str(e),
        "traceback": traceback.format_exc()
    }
    original_print("VORTEX_RESULT_START", flush=True)
    original_print(json.dumps(error_result), flush=True)
    original_print("VORTEX_RESULT_END", flush=True)
    sys.exit(1)
`;

    const scriptPath = path.join(executionDir, 'execute.py');
    await fs.writeFile(scriptPath, executionScript);

    return new Promise((resolve, reject) => {
      const pythonExecutable = configService.getPythonExecutable();
      const child = spawn(pythonExecutable, [scriptPath], {
        cwd: workingDirectory,
        timeout: executionTimeout,
      });

      let stdout = '';
      let stderr = '';
      let executionOutput = '';

      child.stdout.on('data', async (data) => {
        const output = data.toString();
        stdout += output;
        
        // Extract real-time output and status messages
        const lines = output.split('\n');
        for (const line of lines) {
          if (line.startsWith('VORTEX_OUTPUT:')) {
            const userOutput = line.replace('VORTEX_OUTPUT:', '');
            executionOutput += userOutput + '\n';
            
            // Update dataset with real-time output
            try {
              await this.repository.update(dataset.id, {
                executionOutput: executionOutput.trim(),
              });
            } catch (updateError) {
              console.warn('Failed to update execution output:', updateError);
            }
          } else if (line.startsWith('VORTEX_STATUS:')) {
            const statusMessage = line.replace('VORTEX_STATUS:', '');
            executionOutput += `[STATUS] ${statusMessage}\n`;
            
            // Update dataset with status
            try {
              await this.repository.update(dataset.id, {
                executionOutput: executionOutput.trim(),
              });
            } catch (updateError) {
              console.warn('Failed to update execution output:', updateError);
            }
          }
        }
      });

      child.stderr.on('data', async (data) => {
        const errorOutput = data.toString();
        stderr += errorOutput;
        executionOutput += `[ERROR] ${errorOutput}`;
        
        // Update dataset with error output
        try {
          await this.repository.update(dataset.id, {
            executionOutput: executionOutput.trim(),
          });
        } catch (updateError) {
          console.warn('Failed to update execution output:', updateError);
        }
      });

      child.on('close', async code => {
        const executionTime = (Date.now() - startTime) / 1000;

        try {
          // Parse the result from stdout
          const resultMatch = stdout.match(
            /VORTEX_RESULT_START\n([\s\S]*)\nVORTEX_RESULT_END/
          );
          
          if (!resultMatch) {
            throw new Error(`No result found. stdout: ${stdout}, stderr: ${stderr}`);
          }

          const result = JSON.parse(resultMatch[1]);

          if (!result.success) {
            throw new Error(result.error || 'Script execution failed');
          }

          const metadata = result.metadata;
          
          // Validate format against configuration
          if (!this.validateDatasetFormat(metadata.format)) {
            throw new Error(`Dataset format '${metadata.format}' is not allowed. Allowed formats: ${configService.getDatasetsConfig().allowedFormats.join(', ')}`);
          }
          
          // Validate file size against configuration
          if (!this.validateFileSize(result.file_size)) {
            const maxSize = configService.getDatasetsConfig().maxFileSize;
            throw new Error(`Dataset file size (${result.file_size} bytes) exceeds maximum allowed size (${maxSize})`);
          }
          
          resolve({
            metadata: metadata.metadata,
            schema: metadata.schema,
            format: metadata.format,
            filePath: result.file_path,
            fileSize: result.file_size,
            executionTime,
          });
        } catch (error) {
          // Clean up execution directory on error
          try {
            await fs.rmdir(executionDir, { recursive: true });
          } catch (cleanupError) {
            console.warn('Failed to cleanup execution directory:', cleanupError);
          }
          
          reject(
            new Error(
              `Script execution failed: ${error instanceof Error ? error.message : 'Unknown error'}\nstderr: ${stderr}`
            )
          );
        }
      });

      child.on('error', async error => {
        // Clean up execution directory on error
        try {
          await fs.rmdir(executionDir, { recursive: true });
        } catch (cleanupError) {
          console.warn('Failed to cleanup execution directory:', cleanupError);
        }
        
        reject(new Error(`Failed to start Python process: ${error.message}`));
      });
    });
  }

  async getDatasetPreview(id: number, lines: number = 10): Promise<any> {
    try {
      console.log(`[RawDatasetService] Getting preview for dataset ${id}, lines: ${lines}`);
      
      const dataset = await this.findById(id);
      if (!dataset?.filePath || dataset.status !== 'completed') {
        console.error(`[RawDatasetService] Dataset ${id} not found or not completed. Status: ${dataset?.status}`);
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
        console.error(`[RawDatasetService] Failed to read dataset file for dataset ${id}:`, error);
        throw new Error(`Failed to read dataset file: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    } catch (error) {
      console.error(`[RawDatasetService] Error in getDatasetPreview for dataset ${id}:`, error);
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
          script: z.string(),
          tags: z.array(z.string()),
          status: z.enum(['pending', 'generating', 'completed', 'error']),
          error: z.string().nullable(),
          executionOutput: z.string().nullable(),
          metadata: z.record(z.any()).nullable(),
          schema: z.record(z.string()).nullable(),
          format: z.string().nullable(),
          filePath: z.string().nullable(),
          executionTime: z.number().nullable(),
          fileSize: z.number().nullable(),
          createdAt: z.date(),
          updatedAt: z.date(),
        })
      )
    )
    .query(() => rawDatasetService.findAll()),

  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(
      z
        .object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          script: z.string(),
          tags: z.array(z.string()),
          status: z.enum(['pending', 'generating', 'completed', 'error']),
          error: z.string().nullable(),
          executionOutput: z.string().nullable(),
          metadata: z.record(z.any()).nullable(),
          schema: z.record(z.string()).nullable(),
          format: z.string().nullable(),
          filePath: z.string().nullable(),
          executionTime: z.number().nullable(),
          fileSize: z.number().nullable(),
          createdAt: z.date(),
          updatedAt: z.date(),
        })
        .nullable()
    )
    .query(async ({ input }) => rawDatasetService.findById(input.id)),

  create: publicProcedure
    .input(
      z.object({
        name: z.string().min(1),
        description: z.string(),
        script: z.string().min(1),
        tags: z.array(z.string()).optional(),
      })
    )
    .output(
      z.object({
        id: z.number(),
        name: z.string(),
        description: z.string(),
        script: z.string(),
        tags: z.array(z.string()),
        status: z.enum(['pending', 'generating', 'completed', 'error']),
        error: z.string().nullable(),
        executionOutput: z.string().nullable(),
        metadata: z.record(z.any()).nullable(),
        schema: z.record(z.string()).nullable(),
        format: z.string().nullable(),
        filePath: z.string().nullable(),
        executionTime: z.number().nullable(),
        fileSize: z.number().nullable(),
        createdAt: z.date(),
        updatedAt: z.date(),
      })
    )
    .mutation(async ({ input }) => rawDatasetService.create(input)),

  update: publicProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().optional(),
        description: z.string().optional(),
        script: z.string().optional(),
        tags: z.array(z.string()).optional(),
      })
    )
    .output(
      z
        .object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          script: z.string(),
          tags: z.array(z.string()),
          status: z.enum(['pending', 'generating', 'completed', 'error']),
          error: z.string().nullable(),
          executionOutput: z.string().nullable(),
          metadata: z.record(z.any()).nullable(),
          schema: z.record(z.string()).nullable(),
          format: z.string().nullable(),
          filePath: z.string().nullable(),
          executionTime: z.number().nullable(),
          fileSize: z.number().nullable(),
          createdAt: z.date(),
          updatedAt: z.date(),
        })
        .nullable()
    )
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      return rawDatasetService.update(id, data);
    }),

  execute: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawDatasetService.execute(input.id);
      return { success: true };
    }),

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
