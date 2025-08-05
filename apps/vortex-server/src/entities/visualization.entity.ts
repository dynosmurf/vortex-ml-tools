import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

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

@Entity('visualizations')
export class Visualization {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'text' })
  script!: string;

  @Column({ type: 'text', nullable: true })
  renderedHtml!: string | null;

  @Column({
    type: 'varchar',
    length: 50,
    default: 'draft'
  })
  status!: 'draft' | 'executing' | 'completed' | 'error';

  @Column({ type: 'text', nullable: true })
  errorMessage!: string | null;

  @Column({ type: 'json', nullable: true })
  executionOutput!: string[] | null;

  @Column({ type: 'datetime', nullable: true })
  lastExecutionStartedAt!: Date | null;

  @Column({ type: 'json', nullable: true })
  tags!: string[] | null;

  @Column({ type: 'integer', default: 1 })
  version!: number;

  @Column({ type: 'integer', nullable: true })
  frozenFromVisualizationId!: number | null;

  // Input dataset dependencies - can be zero, one, or multiple datasets
  @Column({ type: 'json', nullable: true })
  inputDatasets!: InputDatasetDependency[] | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
