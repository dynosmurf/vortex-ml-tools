import path from 'path';
import { Task } from '../entities/task.entity';
import { configService } from './config.service';

/**
 * Define the header and footer that wrap user defined scripts 
 * for visualization tasks. 
 */

function buildScriptHeader(
  task: Task,
  inputDatasets: any[],
  workingDirectory: string,
): string {
  const vortexServerPath = path.dirname(path.dirname(__dirname)); // Get to vortex-server root
  const pythonUtilsPath = path.join(vortexServerPath, 'python');

  const datasetImports = inputDatasets
    .map(dataset => {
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
    })
    .join('\n');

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
viz_data = ${JSON.stringify({ id: task.id, name: task.name })}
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

function buildScriptFooter(vizDirectory: string): string {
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

export function buildCompleteVizScript(
  task: Task,
  inputDatasets: any[],
  workingDirectory: string,
  vizDirectory: string,
): string {
  const header = buildScriptHeader(task, inputDatasets, workingDirectory);
  const footer = buildScriptFooter(vizDirectory);

  const userScript = task.script
    .split('\n')
    .map((line: string) => `    ${line}`)
    .join('\n');

  return `${header}
    # USER CODE STARTS HERE
${userScript}
    # USER CODE ENDS HERE
  ${footer}`;
}
