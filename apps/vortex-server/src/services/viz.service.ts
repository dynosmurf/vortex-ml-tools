import { z } from 'zod';
import path from 'path';
import { DataSource } from 'typeorm';
import { AppDataSource } from '../data-source.ts';
import { Viz } from '../entities/viz.entity.ts';
import { Dataset } from '../entities/dataset.entity.ts';
import { configService } from './config.service.ts';
import { vizEventEmitter } from '../utils/event-emitter.ts';
import { getRunService } from './run.service';
import { Run } from '../entities/run.entity';

export const createVizSchema = z.object({
  name: z.string(),
  description: z.string(),
  script: z.string(),
  inputDatasets: z.array(z.object({
    datasetId: z.number(),
    datasetName: z.string().optional(),
    version: z.number().optional(),
    requiredColumns: z.array(z.object({
      name: z.string(),
      type: z.enum(['string', 'number', 'boolean', 'date']),
      required: z.boolean(),
      description: z.string().optional(),
    })).optional(),
  })).optional(),
  tags: z.array(z.string()).optional(),
});

export const updateVizSchema = z.object({
  id: z.number(),
  name: z.string().optional(),
  description: z.string().optional(),
  script: z.string().optional(),
  inputDatasets: z.array(z.object({
    datasetId: z.number(),
    datasetName: z.string().optional(),
    version: z.number().optional(),
    requiredColumns: z.array(z.object({
      name: z.string(),
      type: z.enum(['string', 'number', 'boolean', 'date']),
      required: z.boolean(),
      description: z.string().optional(),
    })).optional(),
  })).optional(),
  tags: z.array(z.string()).optional(),
});

export const vizSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string(),
  script: z.string(),
  status: z.enum(['draft', 'executing', 'completed', 'error']),
  errorMessage: z.string().nullable(),
  tags: z.array(z.string()).nullable(),
  version: z.number(),
  frozenFromVizId: z.number().nullable(),
  inputDatasets: z.array(z.object({
    datasetId: z.number(),
    datasetName: z.string().optional(),
    version: z.number().optional(),
    requiredColumns: z.array(z.object({
      name: z.string(),
      type: z.enum(['string', 'number', 'boolean', 'date']),
      required: z.boolean(),
      description: z.string().optional(),
    })).optional(),
  })).nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});


export class VizService {
  private dataSource: DataSource;

  constructor(dataSource?: DataSource) {
    this.dataSource = dataSource || AppDataSource;
  }

  private get vizRepository() {
    return this.dataSource.getRepository(Viz);
  }


  // Helper function to emit real-time events and persist execution output
  private async emitAndPersistExecutionEvent(
    vizId: number,
    type: 'status' | 'output' | 'error' | 'completed',
    data?: {
      status?: 'executing' | 'completed' | 'error';
      output?: string;
      error?: string;
      html?: string;
      htmlFilePath?: string;
    }
  ) {
    // Emit real-time event
    vizEventEmitter.emitVizEvent({
      vizId,
      type,
      data: data || {},
      timestamp: new Date(),
    });

    // Update status in database for status changes
    if (type === 'status' && data?.status) {
      const vizRepository = this.vizRepository;
      const updateData: any = { status: data.status };
      
      // No longer updating lastExecutionStartedAt or executionOutput; handled by Run entity
      
      await vizRepository.update(vizId, updateData);
    }
  }

  async list() {
    try {
      const vizRepository = this.vizRepository;
      const vizs = await vizRepository.find({
        order: { createdAt: 'DESC' }
      });
      
      // Ensure all vizs have the required fields with defaults
      return vizs
    } catch (error) {
      console.error('🚨 Error in viz.service.list:');
      console.error('📝 Error:', error);
      throw error;
    }
  };

  async create(input: z.infer<typeof createVizSchema>) {
    try {
      const vizRepository = this.vizRepository;
      
      // Log a warning if no input datasets are specified
      if (!input.inputDatasets || input.inputDatasets.length === 0) {
        console.warn('⚠️ Creating viz without input datasets. User will need to add datasets before execution.');
      }
      
      const viz = vizRepository.create({
        name: input.name,
        description: input.description,
        script: input.script,
        tags: input.tags || null,
        inputDatasets: input.inputDatasets || null,
        status: 'draft',
        version: 1,
      });

      const savedViz = await vizRepository.save(viz);
      
      // Ensure viz has the required fields with defaults before returning
      return {
        ...savedViz,
        version: savedViz.version ?? 1,
        frozenFromVizId: savedViz.frozenFromVizId ?? null,
        inputDatasets: savedViz.inputDatasets ?? null,
        tags: savedViz.tags ?? null,
      };
    } catch (error) {
      console.error('🚨 Error in viz.service.create:');
      console.error('📝 Error:', error);
      throw error;
    }
  };

  async update (input: z.infer<typeof updateVizSchema>) {
    try {
      const vizRepository = this.vizRepository;
      
      const viz = await vizRepository.findOne({
        where: { id: input.id }
      });
      
      if (!viz) {
        throw new Error('Viz not found');
      }

      // Update basic properties
      if (input.name !== undefined) viz.name = input.name;
      if (input.description !== undefined) viz.description = input.description;
      if (input.script !== undefined) viz.script = input.script;
      if (input.tags !== undefined) viz.tags = input.tags;

      // Update input datasets if provided
      if (input.inputDatasets !== undefined) {
        viz.inputDatasets = input.inputDatasets;
      }

      // Reset status to draft when updated
      viz.status = 'draft';
      viz.errorMessage = null;

      const savedViz = await vizRepository.save(viz);
      
      // Ensure viz has the required fields with defaults before returning
      return savedViz 
    } catch (error) {
      console.error('🚨 Error in viz.service.update:');
      console.error('📝 Error:', error);
      throw error;
    }
  };

  async getById (input: { id: number }) {
    try {
      const vizRepository = this.vizRepository;
      
      const viz = await vizRepository.findOne({
        where: { id: input.id }
      });
      
      if (!viz) {
        return null;
      }
      
      // Ensure viz has the required fields with defaults
      return viz; 
    } catch (error) {
      console.error('🚨 Error in viz.service.getById:');
      console.error('📝 Error:', error);
      throw error;
    }
  };

  async createNewVersion (input: { 
    frozenVizId: number;
    updates: {
      name?: string;
      description?: string;
      script?: string;
      tags?: string[];
    };
  }) {
    try {
      const vizRepository = this.vizRepository;
      
      const originalViz = await vizRepository.findOne({
        where: { id: input.frozenVizId }
      });
      
      if (!originalViz) {
        throw new Error('Original viz not found');
      }

      // Create new viz based on the original
      const newViz = vizRepository.create({
        name: input.updates.name || originalViz.name,
        description: input.updates.description || originalViz.description,
        script: input.updates.script || originalViz.script,
        tags: input.updates.tags || originalViz.tags,
        inputDatasets: originalViz.inputDatasets,
        status: 'draft',
        version: 1, // New vizs always start at version 1
        frozenFromVizId: input.frozenVizId,
      });

      const savedViz = await vizRepository.save(newViz);
      
      // Ensure viz has the required fields with defaults before returning
      return savedViz;
    } catch (error) {
      console.error('🚨 Error in viz.service.createNewVersion:');
      console.error('📝 Error:', error);
      throw error;
    }
  };

  /*
   
  TODO: need to re-implement this function after we implement a "Run" entity
  const getVizHtml = async (input: { id: number }) => {
    try {
      const vizRepository = this.vizRepository;
      
      const viz = await vizRepository.findOne({
        where: { id: input.id }
      });
      
      if (!viz) {
        throw new Error('Viz not found');
      }
      
      if (!viz.renderedHtml) {
        return { html: null };
      }
      
      // Read the HTML file
      try {
        const htmlContent = await fs.readFile(viz.renderedHtml, 'utf-8');
        return { html: htmlContent };
      } catch (fileError) {
        console.error('🚨 Error reading HTML file:', fileError);
        // File doesn't exist or can't be read - return null
        return { html: null };
      }
    } catch (error) {
      console.error('🚨 Error in viz.service.getVizHtml:');
      console.error('📝 Error:', error);
      throw error;
    }
  };
  */

  async deleteViz (input: { id: number }) {
    try {
      const result = await this.vizRepository.delete(input.id);
      return { success: (result.affected || 0) > 0 };
    } catch (error) {
      console.error('🚨 Error in viz.service.delete:');
      console.error('📝 Error:', error);
      throw error;
    }
  };

  async execute(input: { id: number }): Promise<Run> {
    try {
      const viz = await this.vizRepository.findOne({ where: { id: input.id } });
      if (!viz) {
        throw new Error('Viz not found');
      }

      // Emit status change event and clear previous execution output
      await this.emitAndPersistExecutionEvent(viz.id, 'status', { status: 'executing' });

      // Prepare input datasets
      const inputDatasets: any[] = [];
      if (viz.inputDatasets && viz.inputDatasets.length > 0) {
        const rawDatasetRepository = this.dataSource.getRepository(Dataset);
        for (const inputDatasetDep of viz.inputDatasets) {
          const dataset = await rawDatasetRepository.findOne({ where: { id: inputDatasetDep.datasetId } });
          if (dataset) {
            inputDatasets.push({
              id: dataset.id,
              name: dataset.name,
              description: dataset.description,
              filePath: dataset.filePath,
              format: dataset.format,
              version: inputDatasetDep.version || 'latest',
              schema: dataset.schema,
              metadata: dataset.metadata,
            });
          }
        }
      }

      // Build the complete script
      const completeScript = this.buildVizScript(viz, inputDatasets, configService.getWorkingDirectory());

      // Use runService to execute the script for the viz
      const run = await getRunService().executeScript(
        // Pass a fake Task-like object with viz fields for compatibility
        // Or update runService to accept a Viz type and 'viz' sourceType
        viz as any,
        inputDatasets,
        completeScript,
        async (type: string, data: any) => {
          // Emit and persist events for viz execution
          await this.emitAndPersistExecutionEvent(viz.id, type as any, data);
        }
      );

      // Set up completion handling in the background
      this.handleExecutionCompletion(viz, run.id);

      return run;
    } catch (error) {
      await this.emitAndPersistExecutionEvent(input.id, 'error', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Handle execution completion in the background
   */
  private async handleExecutionCompletion(viz: Viz, runId: number): Promise<void> {
    try {
      // Monitor the run for completion
      const run = await getRunService().findById(runId);
      if (!run) {
        console.error(`[VizService] Run ${runId} not found for completion handling`);
        return;
      }

      // Wait for the execution to complete by checking the in-progress tracking
      const checkInterval = setInterval(async () => {
        const currentRun = await getRunService().findById(runId);
        if (!currentRun || currentRun.status !== 'running') {
          clearInterval(checkInterval);

          if (currentRun) {
            await this.processExecutionResult(viz, currentRun);
          }
        }
      }, 1000); // Check every second

    } catch (error) {
      console.error(`[VizService] Error in execution completion handling for run ${runId}:`, error);
    }
  }

  /**
   * Process the execution result and update viz
   */
  private async processExecutionResult(viz: Viz, run: Run): Promise<void> {
    try {
      if (run.status === 'completed') {
        // Read the stdout to get the execution result
        const stdout = await getRunService().readStdout(run.id);
        if (!stdout) {
          console.error(`[VizService] No stdout found for completed run ${run.id}`);
          return;
        }

        // Parse the result from stdout
        const result = this.parseExecutionResult(stdout);
        if (!result) {
          console.error(`[VizService] Failed to parse execution result for run ${run.id}`);
          return;
        }

        // Update viz with result (e.g., htmlFilePath)
        await this.vizRepository.update(viz.id, {
          status: 'completed',
          errorMessage: null,
        });

        await this.emitAndPersistExecutionEvent(viz.id, 'completed', {
          status: 'completed',
          htmlFilePath: result.htmlFilePath,
        });

        console.log(`[VizService] Viz ${viz.id} completed successfully`);
      } else {
        // Handle error case
        await this.vizRepository.update(viz.id, {
          status: 'error',
          errorMessage: run.errorMessage || 'Execution failed',
        });
        await this.emitAndPersistExecutionEvent(viz.id, 'error', {
          error: run.errorMessage || 'Execution failed',
        });
        console.error(`[VizService] Viz ${viz.id} execution failed: ${run.errorMessage}`);
      }
    } catch (error) {
      console.error(`[VizService] Error processing execution result for viz ${viz.id}:`, error);
      await this.emitAndPersistExecutionEvent(viz.id, 'error', {
        error: error instanceof Error ? error.message : 'Unknown error processing result',
      });
    }
  }

  /**
   * Parse execution result from stdout
   */
  private parseExecutionResult(stdout: string): any | null {
    try {
      // Look for VORTEX_RESULT in stdout
      const resultMatch = stdout.match(
        /VORTEX_RESULT_START\n([\s\S]*?)\nVORTEX_RESULT_END/
      );
      if (resultMatch && resultMatch[1]) {
        return JSON.parse(resultMatch[1]);
      }
      return null;
    } catch (error) {
      console.warn('[VizService] Error parsing execution result:', error);
      return null;
    }
  }


  private buildScriptHeader(viz: Viz, inputDatasets: any[], workingDirectory: string): string {
    const vortexServerPath = path.dirname(path.dirname(__dirname)); // Get to vortex-server root
    const pythonUtilsPath = path.join(vortexServerPath, 'python');
    
    const datasetImports = inputDatasets.map(dataset => {
      const varName = dataset.name.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();
      const filePath = path.resolve(dataset.filePath);
      
      if (dataset.format === 'csv') {
        return `${varName} = pd.read_csv(r"${filePath}", low_memory=False)`;
      } else if (dataset.format === 'json') {
        return `${varName} = pd.read_json(r"${filePath}")`;
      } else if (dataset.format === 'parquet') {
        return `${varName} = pd.read_parquet(r"${filePath}")`;
      } else if (dataset.format === 'pickle') {
        return `${varName} = pd.read_pickle(r"${filePath}")`;
      } else {
        return `# Unsupported format for ${dataset.name}: ${dataset.format}`;
      }
    }).join('\n');

    return `#!/usr/bin/env python3
import sys
import os
from pathlib import Path

# Add the Python utilities to the path
vortex_utils_path = r"${pythonUtilsPath}"
if vortex_utils_path not in sys.path:
    sys.path.insert(0, vortex_utils_path)

# Import Vortex utilities
from vortex_utils import (
    Viz, VizHelper, initialize_viz_environment,
    output_viz_result_to_file, handle_script_error, original_print, print
)
import pandas as pd
import numpy as np
import matplotlib
matplotlib.use('Agg')  # Use non-interactive backend
import matplotlib.pyplot as plt
import seaborn as sns
import json

# Set up plotting style
plt.style.use('default')
sns.set_palette("husl")

# Working directory
WORKING_DIR = r"${workingDirectory}"
os.chdir(WORKING_DIR)

# Initialize viz environment
viz_data = ${JSON.stringify({ id: viz.id, name: viz.name })}
input_datasets_data = ${JSON.stringify(inputDatasets)}
viz = initialize_viz_environment(viz_data, input_datasets_data)

# Initialize compatibility helper
viz_helper = viz.viz_helper

# Load input datasets
original_print("VORTEX_STATUS:Loading input datasets...", flush=True)
${datasetImports}

# Available datasets: ${inputDatasets.map(d => d.name.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase()).join(', ')}

original_print("VORTEX_STATUS:Executing viz script...", flush=True)

# Helper functions for backward compatibility
def add_html(content):
    return viz_helper.add_html(content)

def add_figure(fig, title="Chart"):
    return viz_helper.add_figure(fig, title)

def add_df(df, title="Data Table", max_rows=None, show_shape=True):
    return viz_helper.add_df(df, title, max_rows, show_shape)

def fig_to_base64(fig):
    return viz_helper.fig_to_base64(fig)

try:`;
  }

  private buildScriptFooter(viz: Viz, workingDirectory: string): string {
    const outputDirectory = configService.getVizsDirectory();
    
    return `
    # Process outputs using utility function
    # If user didn't call viz.output_html(), use the helper content
    try:
        viz.get_html()
    except ValueError:
        # No HTML was set, use the viz helper content
        viz_helper.finish_html_document()
        final_html = viz_helper.get_html()
        viz.output_html(final_html)
    
    output_viz_result_to_file(viz, r"${outputDirectory}")

except Exception as e:
    handle_script_error(e)`;
  }

  buildVizScript(viz: Viz, inputDatasets: any[], workingDirectory: string): string {
    const header = this.buildScriptHeader(viz, inputDatasets, workingDirectory);
    const footer = this.buildScriptFooter(viz, workingDirectory);
    
    const userScript = viz.script.split('\n').map((line: string) => `    ${line}`).join('\n');
    
    return `${header}
      # USER CODE STARTS HERE
  ${userScript}
      # USER CODE ENDS HERE
  ${footer}`;
  }

}

let vizServiceInstance: VizService | null = null;
export function getVizService(): VizService {
  if (!vizServiceInstance) {
    vizServiceInstance = new VizService();
  }
  return vizServiceInstance;
}