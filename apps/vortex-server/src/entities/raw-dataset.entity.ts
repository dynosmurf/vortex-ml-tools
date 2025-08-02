import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('raw_datasets')
export class RawDataset {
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

  @Column({ type: 'varchar', length: 50, default: 'pending' })
  status!: 'pending' | 'generating' | 'completed' | 'error';

  @Column({ type: 'text', nullable: true })
  error!: string | null;

  @Column({ type: 'text', nullable: true })
  executionOutput!: string | null;

  @Column({ type: 'json', nullable: true })
  metadata!: Record<string, any> | null;

  @Column({ type: 'json', nullable: true })
  schema!: Record<string, string> | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  format!: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  filePath!: string | null;

  @Column({ type: 'float', nullable: true })
  executionTime!: number | null;

  @Column({ type: 'bigint', nullable: true })
  fileSize!: number | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
