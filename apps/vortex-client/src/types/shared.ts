export interface InputColumnSpec {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date';
  required: boolean;
  description?: string;
}

export interface InputDatasetDependency {
  datasetId: number;
  datasetName?: string; // For display purposes
  version?: number; // If not specified, use latest version
  requiredColumns?: InputColumnSpec[];
}

export interface Run {
  id: number;
  sourceType: 'task' | 'viz';
  sourceId: number;
  taskVersion?: number | null;
  status: 'idle' | 'running' | 'completed' | 'error' | 'cancelled';
  startTime: Date;
  endTime: Date | null;
  exitCode: number | null;
  stdoutPath: string | null;
  stderrPath: string | null;
  scriptPath: string | null;
  errorMessage: string | null;
  metadata: Record<string, unknown> | null;
  result: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Task {
  id: number;
  name: string;
  type: 'task' | 'viz';
  description: string;
  script: string;
  tags: string[];
  status: 'draft' | 'executing' | 'completed' | 'error' | 'frozen';
  error: string | null;
  version: number;
  frozenFromTaskId: number | null;
  inputDatasets: InputDatasetDependency[] | null;
  rerunAutomatically: boolean;
  latestRun: Run | null;
  generatedDatasets: Array<{
    id: number;
    name: string;
    status: 'completed' | 'error';
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

export interface Dataset {
  id: number;
  name: string;
  description: string;
  tags: string[] | null;
  status: 'completed' | 'error';
  error: string | null;
  metadata?: Record<string, unknown> | null;
  schema?: Record<string, unknown> | null;
  format?: string | null;
  filePath?: string | null;
  executionTime: number | null;
  fileSize?: number | null;
  sourceTaskId: number;
  version: number;
  previousDatasetId: number | null;
  sourceTask?: {
    id: number;
    name: string;
    version: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

// For compatibility with visualization components, Task can be used as Visualization
export type Visualization = Task;

export type TaskTabType = 'details' | 'inputs' | 'script' | 'runs' | 'view';
export type VisualizationEditorTabType = TaskTabType;
