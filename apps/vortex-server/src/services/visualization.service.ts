import { z } from 'zod';
import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import { observable } from '@trpc/server/observable';
import { AppDataSource } from '../data-source.ts';
import { Visualization } from '../entities/visualization.entity.ts';
import { RawDataset } from '../entities/raw-dataset.entity.ts';
import { publicProcedure } from '../utils/trpc.ts';
import { configService } from './config.service.ts';
import { visualizationEventEmitter } from '../utils/event-emitter.ts';

// Helper function to emit real-time events and persist execution output
async function emitAndPersistExecutionEvent(
  visualizationId: number,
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
  visualizationEventEmitter.emitVisualizationEvent({
    visualizationId,
    type,
    data: data || {},
    timestamp: new Date(),
  });

  // Persist output to database if it's console output
  if (type === 'output' && data?.output) {
    const visualizationRepository = AppDataSource.getRepository(Visualization);
    const visualization = await visualizationRepository.findOne({
      where: { id: visualizationId }
    });
    
    if (visualization) {
      const currentOutput = visualization.executionOutput || [];
      currentOutput.push(data.output);
      
      await visualizationRepository.update(visualizationId, {
        executionOutput: currentOutput
      });
    }
  }

  // Update status in database for status changes
  if (type === 'status' && data?.status) {
    const visualizationRepository = AppDataSource.getRepository(Visualization);
    const updateData: any = { status: data.status };
    
    if (data.status === 'executing') {
      updateData.lastExecutionStartedAt = new Date();
      updateData.executionOutput = []; // Clear previous output when starting execution
    }
    
    await visualizationRepository.update(visualizationId, updateData);
  }
}

// Helper function to persist output to database without emitting events
async function persistOutputToDatabase(visualizationId: number, output: string) {
  try {
    console.log("Persising Output For: ", visualizationId, output)
    const visualizationRepository = AppDataSource.getRepository(Visualization);
    const visualization = await visualizationRepository.findOne({
      where: { id: visualizationId }
    });
    
    if (visualization) {
      const currentOutput = visualization.executionOutput || [];
      currentOutput.push(output);

      console.log("???", currentOutput.length)

      await visualizationRepository.update(visualizationId, {
        executionOutput: currentOutput
      });
    }
  } catch (error) {
    console.error('Error persisting output to database:', error);
  }
}

const createVisualizationSchema = z.object({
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

const updateVisualizationSchema = z.object({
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

const visualizationSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string(),
  script: z.string(),
  renderedHtml: z.string().nullable(),
  status: z.enum(['draft', 'executing', 'completed', 'error']),
  errorMessage: z.string().nullable(),
  tags: z.array(z.string()).nullable(),
  version: z.number(),
  frozenFromVisualizationId: z.number().nullable(),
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

export const list = async () => {
  try {
    const visualizationRepository = AppDataSource.getRepository(Visualization);
    const visualizations = await visualizationRepository.find({
      order: { createdAt: 'DESC' }
    });
    
    // Ensure all visualizations have the required fields with defaults
    return visualizations.map(viz => ({
      ...viz,
      version: viz.version ?? 1,
      frozenFromVisualizationId: viz.frozenFromVisualizationId ?? null,
      inputDatasets: viz.inputDatasets ?? null,
      tags: viz.tags ?? null,
    }));
  } catch (error) {
    console.error('🚨 Error in visualization.service.list:');
    console.error('📝 Error:', error);
    throw error;
  }
};

export const create = async (input: z.infer<typeof createVisualizationSchema>) => {
  try {
    const visualizationRepository = AppDataSource.getRepository(Visualization);
    
    // Log a warning if no input datasets are specified
    if (!input.inputDatasets || input.inputDatasets.length === 0) {
      console.warn('⚠️ Creating visualization without input datasets. User will need to add datasets before execution.');
    }
    
    const visualization = visualizationRepository.create({
      name: input.name,
      description: input.description,
      script: input.script,
      tags: input.tags || null,
      inputDatasets: input.inputDatasets || null,
      status: 'draft',
      version: 1,
    });

    const savedVisualization = await visualizationRepository.save(visualization);
    
    // Ensure visualization has the required fields with defaults before returning
    return {
      ...savedVisualization,
      version: savedVisualization.version ?? 1,
      frozenFromVisualizationId: savedVisualization.frozenFromVisualizationId ?? null,
      inputDatasets: savedVisualization.inputDatasets ?? null,
      tags: savedVisualization.tags ?? null,
    };
  } catch (error) {
    console.error('🚨 Error in visualization.service.create:');
    console.error('📝 Error:', error);
    throw error;
  }
};

export const update = async (input: z.infer<typeof updateVisualizationSchema>) => {
  try {
    const visualizationRepository = AppDataSource.getRepository(Visualization);
    
    const visualization = await visualizationRepository.findOne({
      where: { id: input.id }
    });
    
    if (!visualization) {
      throw new Error('Visualization not found');
    }

    // Update basic properties
    if (input.name !== undefined) visualization.name = input.name;
    if (input.description !== undefined) visualization.description = input.description;
    if (input.script !== undefined) visualization.script = input.script;
    if (input.tags !== undefined) visualization.tags = input.tags;

    // Update input datasets if provided
    if (input.inputDatasets !== undefined) {
      visualization.inputDatasets = input.inputDatasets;
    }

    // Reset status to draft when updated
    visualization.status = 'draft';
    visualization.renderedHtml = null;
    visualization.errorMessage = null;

    const savedVisualization = await visualizationRepository.save(visualization);
    
    // Ensure visualization has the required fields with defaults before returning
    return {
      ...savedVisualization,
      version: savedVisualization.version ?? 1,
      frozenFromVisualizationId: savedVisualization.frozenFromVisualizationId ?? null,
      inputDatasets: savedVisualization.inputDatasets ?? null,
      tags: savedVisualization.tags ?? null,
    };
  } catch (error) {
    console.error('🚨 Error in visualization.service.update:');
    console.error('📝 Error:', error);
    throw error;
  }
};

export const getById = async (input: { id: number }) => {
  try {
    const visualizationRepository = AppDataSource.getRepository(Visualization);
    
    const visualization = await visualizationRepository.findOne({
      where: { id: input.id }
    });
    
    if (!visualization) {
      return null;
    }
    
    // Ensure visualization has the required fields with defaults
    return {
      ...visualization,
      version: visualization.version ?? 1,
      frozenFromVisualizationId: visualization.frozenFromVisualizationId ?? null,
      inputDatasets: visualization.inputDatasets ?? null,
      tags: visualization.tags ?? null,
    };
  } catch (error) {
    console.error('🚨 Error in visualization.service.getById:');
    console.error('📝 Error:', error);
    throw error;
  }
};

export const createNewVersion = async (input: { 
  frozenVisualizationId: number;
  updates: {
    name?: string;
    description?: string;
    script?: string;
    tags?: string[];
  };
}) => {
  try {
    const visualizationRepository = AppDataSource.getRepository(Visualization);
    
    const originalVisualization = await visualizationRepository.findOne({
      where: { id: input.frozenVisualizationId }
    });
    
    if (!originalVisualization) {
      throw new Error('Original visualization not found');
    }

    // Create new visualization based on the original
    const newVisualization = visualizationRepository.create({
      name: input.updates.name || originalVisualization.name,
      description: input.updates.description || originalVisualization.description,
      script: input.updates.script || originalVisualization.script,
      tags: input.updates.tags || originalVisualization.tags,
      inputDatasets: originalVisualization.inputDatasets,
      status: 'draft',
      version: 1, // New visualizations always start at version 1
      frozenFromVisualizationId: input.frozenVisualizationId,
    });

    const savedVisualization = await visualizationRepository.save(newVisualization);
    
    // Ensure visualization has the required fields with defaults before returning
    return {
      ...savedVisualization,
      version: savedVisualization.version ?? 1,
      frozenFromVisualizationId: savedVisualization.frozenFromVisualizationId ?? null,
      inputDatasets: savedVisualization.inputDatasets ?? null,
      tags: savedVisualization.tags ?? null,
    };
  } catch (error) {
    console.error('🚨 Error in visualization.service.createNewVersion:');
    console.error('📝 Error:', error);
    throw error;
  }
};

export const getVisualizationHtml = async (input: { id: number }) => {
  try {
    const visualizationRepository = AppDataSource.getRepository(Visualization);
    
    const visualization = await visualizationRepository.findOne({
      where: { id: input.id }
    });
    
    if (!visualization) {
      throw new Error('Visualization not found');
    }
    
    if (!visualization.renderedHtml) {
      return { html: null };
    }
    
    // Read the HTML file
    try {
      const htmlContent = await fs.readFile(visualization.renderedHtml, 'utf-8');
      return { html: htmlContent };
    } catch (fileError) {
      console.error('🚨 Error reading HTML file:', fileError);
      // File doesn't exist or can't be read - return null
      return { html: null };
    }
  } catch (error) {
    console.error('🚨 Error in visualization.service.getVisualizationHtml:');
    console.error('📝 Error:', error);
    throw error;
  }
};

export const deleteVisualization = async (input: { id: number }) => {
  try {
    const visualizationRepository = AppDataSource.getRepository(Visualization);
    const result = await visualizationRepository.delete(input.id);
    return { success: (result.affected || 0) > 0 };
  } catch (error) {
    console.error('🚨 Error in visualization.service.delete:');
    console.error('📝 Error:', error);
    throw error;
  }
};

export const execute = async (input: { id: number }) => {
  try {
    const visualizationRepository = AppDataSource.getRepository(Visualization);
    
    const visualization = await visualizationRepository.findOne({
      where: { id: input.id }
    });
    
    if (!visualization) {
      throw new Error('Visualization not found');
    }

    // Emit status change event and clear previous execution output
    await emitAndPersistExecutionEvent(visualization.id, 'status', { status: 'executing' });

    // Set status to executing - output clearing is handled by emitAndPersistExecutionEvent
    visualization.status = 'executing';
    visualization.errorMessage = null;
    visualization.lastExecutionStartedAt = new Date();
    await visualizationRepository.save(visualization);

    // Execute the script asynchronously
    executeVisualizationScript(visualization).catch(async (error) => {
      console.error('🚨 Error during visualization execution:', error);
      try {
        visualization.status = 'error';
        visualization.errorMessage = error.message;
        await visualizationRepository.save(visualization);

        // Emit error event
        visualizationEventEmitter.emitVisualizationEvent({
          visualizationId: visualization.id,
          type: 'error',
          data: { status: 'error', error: error.message },
          timestamp: new Date(),
        });
      } catch (saveError) {
        console.error('🚨 Error saving error state:', saveError);
      }
    });

    // Ensure visualization has the required fields with defaults before returning
    return {
      ...visualization,
      version: visualization.version ?? 1,
      frozenFromVisualizationId: visualization.frozenFromVisualizationId ?? null,
      inputDatasets: visualization.inputDatasets ?? null,
      tags: visualization.tags ?? null,
    };
  } catch (error) {
    console.error('🚨 Error in visualization.service.execute:');
    console.error('📝 Error:', error);
    throw error;
  }
};

async function executeVisualizationScript(visualization: Visualization): Promise<void> {
  const visualizationRepository = AppDataSource.getRepository(Visualization);
  const workingDirectory = configService.getWorkingDirectory();

  try {
    // Emit progress event
    await emitAndPersistExecutionEvent(
      visualization.id,
      'output',
      { output: 'VORTEX_STATUS: Preparing script execution environment...' }
    );

    // Prepare script execution environment
    const scriptsDir = path.join(workingDirectory, 'scripts');
    await fs.mkdir(scriptsDir, { recursive: true });

    // Load input datasets
    const inputDatasets: any[] = [];
    if (visualization.inputDatasets && visualization.inputDatasets.length > 0) {
      await emitAndPersistExecutionEvent(
        visualization.id,
        'output',
        { output: 'VORTEX_STATUS: Loading input datasets...' }
      );

      const rawDatasetRepository = AppDataSource.getRepository(RawDataset);
      for (const inputDatasetDep of visualization.inputDatasets) {
        const dataset = await rawDatasetRepository.findOne({
          where: { id: inputDatasetDep.datasetId }
        });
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

          await emitAndPersistExecutionEvent(
            visualization.id,
            'output',
            { output: `VORTEX_STATUS: Loaded dataset: ${dataset.name}` }
          );
        }
      }
    }

    // Create the complete script with header, user code, and footer
    const completeScript = buildVisualizationScript(visualization, inputDatasets, workingDirectory);
    
    const scriptPath = path.join(scriptsDir, `viz-${visualization.id}-${Date.now()}.py`);
    console.log("[VisualizationService] Writing script to:", scriptPath);
    await fs.writeFile(scriptPath, completeScript);

    await emitAndPersistExecutionEvent(
      visualization.id,
      'output',
      { output: 'VORTEX_STATUS: Starting Python script execution...' }
    );

    // Prepare environment variables
    const envVars: Record<string, string> = {
      ...process.env,
      PYTHONPATH: scriptsDir,
      VIZ_ID: visualization.id.toString(),
      VIZ_NAME: visualization.name,
      DATA_DIR: workingDirectory,
    };

    // Get the configured Python executable
    const pythonExecutable = configService.getPythonExecutable();
    const executionTimeout = configService.getExecutionTimeout();

    const result = await executeScript(scriptPath, envVars, pythonExecutable, executionTimeout, workingDirectory, visualization.id);
    
    // Update visualization with result - use update() to avoid overwriting executionOutput
    await visualizationRepository.update(visualization.id, {
      status: 'completed',
      renderedHtml: result.htmlFilePath,
      errorMessage: null,
    });

    // Emit completion event
    await emitAndPersistExecutionEvent(
      visualization.id,
      'completed',
      { status: 'completed', htmlFilePath: result.htmlFilePath }
    );

    // Cleanup script file
    try {
      await fs.unlink(scriptPath);
    } catch (cleanupError) {
      console.warn(`Failed to cleanup script file: ${cleanupError}`);
    }

  } catch (error) {
    console.error('🚨 Error during script execution:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    // Update visualization with error - use update() to avoid overwriting executionOutput
    await visualizationRepository.update(visualization.id, {
      status: 'error',
      errorMessage: errorMessage,
    });

    // Emit error event
    await emitAndPersistExecutionEvent(
      visualization.id,
      'error',
      { status: 'error', error: errorMessage || 'Unknown error occurred' }
    );

    throw error;
  }
}

function buildScriptHeader(visualization: Visualization, inputDatasets: any[], workingDirectory: string): string {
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
    Viz, VisualizationHelper, initialize_viz_environment,
    output_visualization_result_to_file, handle_script_error, original_print, print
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

# Initialize visualization environment
viz_data = ${JSON.stringify({ id: visualization.id, name: visualization.name })}
input_datasets_data = ${JSON.stringify(inputDatasets)}
viz = initialize_viz_environment(viz_data, input_datasets_data)

# Initialize compatibility helper
visualization_helper = viz.visualization_helper

# Load input datasets
original_print("VORTEX_STATUS:Loading input datasets...", flush=True)
${datasetImports}

# Available datasets: ${inputDatasets.map(d => d.name.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase()).join(', ')}

original_print("VORTEX_STATUS:Executing visualization script...", flush=True)

# Helper functions for backward compatibility
def add_html(content):
    return visualization_helper.add_html(content)

def add_figure(fig, title="Chart"):
    return visualization_helper.add_figure(fig, title)

def add_df(df, title="Data Table", max_rows=None, show_shape=True):
    return visualization_helper.add_df(df, title, max_rows, show_shape)

def fig_to_base64(fig):
    return visualization_helper.fig_to_base64(fig)

try:`;
}

function buildScriptFooter(visualization: Visualization, workingDirectory: string): string {
  const outputDirectory = path.join(workingDirectory, 'visualizations');
  
  return `
    # Process outputs using utility function
    # If user didn't call viz.output_html(), use the helper content
    try:
        viz.get_html()
    except ValueError:
        # No HTML was set, use the visualization helper content
        visualization_helper.finish_html_document()
        final_html = visualization_helper.get_html()
        viz.output_html(final_html)
    
    output_visualization_result_to_file(viz, r"${outputDirectory}")

except Exception as e:
    handle_script_error(e)`;
}

function buildVisualizationScript(visualization: Visualization, inputDatasets: any[], workingDirectory: string): string {
  const header = buildScriptHeader(visualization, inputDatasets, workingDirectory);
  const footer = buildScriptFooter(visualization, workingDirectory);
  
  const userScript = visualization.script.split('\n').map((line: string) => `    ${line}`).join('\n');
  
  return `${header}
    # USER CODE STARTS HERE
${userScript}
    # USER CODE ENDS HERE
${footer}`;
}

function executeScript(scriptPath: string, envVars: Record<string, string>, pythonExecutable: string, executionTimeout: number, workingDirectory: string, visualizationId: number): Promise<{ htmlFilePath: string }> {
  return new Promise((resolve, reject) => {
    const pythonProcess = spawn(pythonExecutable, [scriptPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: envVars,
      cwd: workingDirectory,
      timeout: executionTimeout,
    });

    let stdout = '';
    let stderr = '';

    pythonProcess.stdout.on('data', (data) => {
      const output = data.toString();
      stdout += output;
      
      // Emit real-time output events and persist to database
      const lines = output.split('\n').filter((line: string) => line.trim());
      for (const line of lines) {
        if (line.trim()) {
          // Emit real-time event
          visualizationEventEmitter.emitVisualizationEvent({
            visualizationId,
            type: 'output',
            data: { output: line },
            timestamp: new Date(),
          });

          // Persist to database asynchronously
          persistOutputToDatabase(visualizationId, line).catch((error: any) => {
            console.error('Failed to persist output:', error);
          });
        }
      }
    });

    pythonProcess.stderr.on('data', (data) => {
      const errorOutput = data.toString();
      stderr += errorOutput;
      
      // Emit real-time error output events and persist to database
      const lines = errorOutput.split('\n').filter((line: string) => line.trim());
      for (const line of lines) {
        if (line.trim()) {
          const errorLine = `ERROR: ${line}`;
          
          visualizationEventEmitter.emitVisualizationEvent({
            visualizationId,
            type: 'output',
            data: { output: errorLine },
            timestamp: new Date(),
          });

          // Persist to database asynchronously
          persistOutputToDatabase(visualizationId, errorLine).catch((error: any) => {
            console.error('Failed to persist error output:', error);
          });
        }
      }
    });

    pythonProcess.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`Script execution failed with code ${code}: ${stderr}`));
        return;
      }

      try {
        // Look for VORTEX_RESULT in stdout
        const resultMatch = stdout.match(/VORTEX_RESULT_START\n([\s\S]*?)\nVORTEX_RESULT_END/);

        if (resultMatch && resultMatch[1]) {
          const result = JSON.parse(resultMatch[1]);
          console.log('Visualization execution result:', result);
          if (result.success) {
            resolve({ htmlFilePath: result.htmlFilePath });
          } else {
            reject(new Error(result.message || 'Visualization execution failed'));
          }
        } else {
          reject(new Error('No result found in script output'));
        }
      } catch (parseError) {
        reject(new Error(`Failed to parse script result: ${parseError}`));
      }
    });

    pythonProcess.on('error', (error) => {
      visualizationEventEmitter.emitVisualizationEvent({
        visualizationId,
        type: 'error',
        data: { error: `Failed to start Python process: ${error.message}` },
        timestamp: new Date(),
      });
      reject(new Error(`Failed to start Python process: ${error.message}`));
    });
  });
}

export const visualizationService = {
  list: publicProcedure
    .output(z.array(visualizationSchema))
    .query(async () => list()),
    
  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(visualizationSchema.nullable())
    .query(async ({ input }) => getById(input)),
    
  getVisualizationHtml: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(z.object({ html: z.string().nullable() }))
    .query(async ({ input }) => getVisualizationHtml(input)),
    
  create: publicProcedure
    .input(createVisualizationSchema)
    .output(visualizationSchema)
    .mutation(async ({ input }) => create(input)),
    
  update: publicProcedure
    .input(updateVisualizationSchema)
    .output(visualizationSchema)
    .mutation(async ({ input }) => update(input)),
    
  createNewVersion: publicProcedure
    .input(z.object({
      frozenVisualizationId: z.number(),
      updates: z.object({
        name: z.string().optional(),
        description: z.string().optional(),
        script: z.string().optional(),
        tags: z.array(z.string()).optional(),
      }),
    }))
    .output(visualizationSchema)
    .mutation(async ({ input }) => createNewVersion(input)),
    
  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ input }) => deleteVisualization(input)),
    
  execute: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(visualizationSchema)
    .mutation(async ({ input }) => execute(input)),

  // Get execution output for a visualization
  getExecutionOutput: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(z.object({
      output: z.array(z.string()).nullable(),
      status: z.enum(['draft', 'executing', 'completed', 'error']),
      errorMessage: z.string().nullable(),
      lastExecutionStartedAt: z.date().nullable(),
    }))
    .query(async ({ input }) => {
      const visualizationRepository = AppDataSource.getRepository(Visualization);
      const visualization = await visualizationRepository.findOne({
        where: { id: input.id }
      });
      
      if (!visualization) {
        throw new Error('Visualization not found');
      }
      
      return {
        output: visualization.executionOutput || null,
        status: visualization.status,
        errorMessage: visualization.errorMessage,
        lastExecutionStartedAt: visualization.lastExecutionStartedAt,
      };
    }),

  // Subscription for real-time execution updates
  onExecutionUpdate: publicProcedure
    .input(z.object({ visualizationId: z.number() }))
    .subscription(({ input }) => {
      console.log(`🔔 New subscription for visualization ${input.visualizationId}`);
      
      return observable<{
        type: 'status' | 'output' | 'error' | 'completed';
        data: {
          status?: 'executing' | 'completed' | 'error';
          output?: string;
          error?: string;
          html?: string;
          htmlFilePath?: string;
        };
        timestamp: Date;
      }>((emit) => {
        console.log(`📡 Setting up observer for visualization ${input.visualizationId}`);
        
        const unsubscribe = visualizationEventEmitter.subscribeToVisualization(
          input.visualizationId,
          (event) => {
            console.log(`📨 Emitting event for visualization ${input.visualizationId}:`, event.type);
            emit.next({
              type: event.type,
              data: event.data,
              timestamp: event.timestamp,
            });
          }
        );

        return () => {
          console.log(`🔕 Unsubscribing from visualization ${input.visualizationId}`);
          unsubscribe();
        };
      });
    }),
};
