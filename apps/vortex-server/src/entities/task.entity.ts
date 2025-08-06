import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ValueTransformer,
} from 'typeorm';
import { Dataset } from './dataset.entity';
import { Run } from './run.entity';

// Custom transformer to store timestamps with millisecond precision
const timestampTransformer: ValueTransformer = {
  to: (value: Date | null): string | null => {
    if (!value) return null;
    // Store as ISO string which includes milliseconds
    return value.toISOString();
  },
  from: (value: string | null): Date | null => {
    if (!value) return null;
    // Parse from ISO string back to Date
    return new Date(value);
  },
};

export interface InputDatasetDependency {
  datasetId: number;
  datasetName?: string; // For display purposes
  version?: number; // If not specified, use latest version
  requiredColumns?: InputColumnSpec[];
}

export interface InputColumnSpec {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date';
  required: boolean;
  description?: string;
}

@Entity('tasks')
export class Task {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'varchar', length: 50, default: 'task' })
  type!: 'task' | 'viz'

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'text' })
  script!: string;

  @Column({ type: 'json' })
  tags!: string[];

  @Column({ type: 'varchar', length: 50, default: 'draft' })
  status!: 'draft' | 'executing' | 'completed' | 'error' | 'frozen';

  @Column({ type: 'text', nullable: true })
  error!: string | null;


  @Column({ type: 'integer', default: 1 })
  version!: number;

  @Column({ type: 'integer', nullable: true })
  frozenFromTaskId!: number | null;

  // Input dataset dependencies - can be zero, one, or multiple datasets
  @Column({ type: 'json', nullable: false, default: "[]" })
  inputDatasets!: InputDatasetDependency[];

  @Column({ type: 'boolean', default: false })
  rerunAutomatically!: boolean;

  // Results - generated datasets (loaded manually in service)
  generatedDatasets!: Dataset[];

  // Latest run for this task (loaded manually in service)
  latestRun!: Run | null;

  @Column({ 
    type: 'text',
    transformer: timestampTransformer,
    nullable: false
  })
  createdAt!: Date;

  @Column({ 
    type: 'text',
    transformer: timestampTransformer,
    nullable: false
  })
  updatedAt!: Date;
}
