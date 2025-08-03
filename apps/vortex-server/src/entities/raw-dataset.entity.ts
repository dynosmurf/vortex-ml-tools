import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { DatasetGenerationTask } from './dataset-generation-task.entity';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { FeatureTask } from './feature-task.entity';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { FinalizeTask } from './finalize-task.entity';

@Entity('raw_datasets')
export class RawDataset {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'json', nullable: true })
  tags!: string[];

  @Column({ type: 'varchar', length: 50, default: 'completed' })
  status!: 'completed' | 'error';

  @Column({ type: 'text', nullable: true })
  error!: string | null;

  @Column({ type: 'json', nullable: true })
  metadata!: Record<string, any> | null;

  @Column({ type: 'json', nullable: true })
  schema!: Record<string, string> | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  format!: string | null;

  @Column({ type: 'varchar', length: 500, nullable: false })
  filePath!: string;

  @Column({ type: 'float', nullable: true })
  executionTime!: number | null;

  @Column({ type: 'bigint', nullable: true })
  fileSize!: number | null;

  @Column({ type: 'integer', nullable: false })
  sourceTaskId!: number;

  @Column({ type: 'varchar', length: 50, default: 'generation' })
  sourceType!: 'generation' | 'feature' | 'finalize';

  @Column({ type: 'integer', default: 1 })
  version!: number;

  @Column({ type: 'integer', nullable: true })
  previousDatasetId!: number | null;

  // Dynamic relationships based on sourceType
  // These will be populated manually in services to avoid multiple FK constraints on the same column
  sourceTask?: DatasetGenerationTask;
  sourceFeatureTask?: FeatureTask;
  sourceFinalizeTask?: FinalizeTask;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
