export type TaskEditorTabType = 'details' | 'inputs' | 'script';

export interface InputColumnSpec {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date';
  required: boolean;
  description?: string;
}

export interface InputDatasetDependency {
  datasetId: number;
  version?: number;
  requiredColumns?: InputColumnSpec[];
}