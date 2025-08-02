import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { DatasetGenerationTask } from './dataset-generation-task.entity';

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

  @Column({ type: 'integer', default: 1 })
  version!: number;

  @Column({ type: 'integer', nullable: true })
  previousDatasetId!: number | null;

  @ManyToOne(() => DatasetGenerationTask, task => task.generatedDatasets)
  @JoinColumn({ name: 'sourceTaskId' })
  sourceTask!: DatasetGenerationTask;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
