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

export interface SelectedFeature {
  datasetId: number;
  datasetName: string;
  featureColumns: string[];
}

@Entity('finalize_tasks')
export class FinalizeTask {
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

  // Base dataset configuration
  @Column({ type: 'integer', nullable: false })
  baseDatasetId!: number;

  @ManyToOne(() => RawDataset, { eager: true })
  @JoinColumn({ name: 'baseDatasetId' })
  baseDataset!: RawDataset;

  // Selected features from various feature datasets
  @Column({ type: 'json' })
  selectedFeatures!: SelectedFeature[];

  @Column({ type: 'boolean', default: false })
  rerunAutomatically!: boolean;

  // Results - finalized datasets (loaded manually in service)
  finalizedDatasets!: RawDataset[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
