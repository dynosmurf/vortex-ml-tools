export type VisualizationEditorTabType = 'details' | 'inputs' | 'script' | 'view';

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

export interface Visualization {
  id: number;
  name: string;
  description: string;
  script: string;
  renderedHtml: string | null;
  status: 'draft' | 'executing' | 'completed' | 'error';
  errorMessage: string | null;
  tags: string[] | null;
  version: number;
  frozenFromVisualizationId: number | null;
  inputDatasets: InputDatasetDependency[] | null;
  createdAt: Date;
  updatedAt: Date;
}