import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { RawDataset } from './raw-dataset.entity';

export interface InputColumnSpec {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date';
  required: boolean;
  description?: string;
}

@Entity('feature_tasks')
export class FeatureTask {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'text' })
  script!: string;

  @Column({ type: 'json', nullable: true })
  tags!: string[];

  @Column({ type: 'varchar', length: 50, default: 'draft' })
  status!: 'draft' | 'executing' | 'completed' | 'error' | 'frozen';

  @Column({ type: 'text', nullable: true })
  error!: string | null;

  @Column({ type: 'text', nullable: true })
  executionOutput!: string | null;

  @Column({ type: 'integer', default: 1 })
  version!: number;

  @Column({ type: 'integer', nullable: true })
  frozenFromTaskId!: number | null;

  // Input dataset configuration
  @Column({ type: 'integer', nullable: false })
  inputDatasetId!: number;

  @ManyToOne(() => RawDataset, { eager: true })
  @JoinColumn({ name: 'inputDatasetId' })
  inputDataset!: RawDataset;

  @Column({ type: 'json' })
  expectedColumns!: InputColumnSpec[];

  @Column({ type: 'boolean', default: false })
  rerunAutomatically!: boolean;

  // Results - generated datasets (loaded manually in service)
  generatedDatasets!: RawDataset[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
