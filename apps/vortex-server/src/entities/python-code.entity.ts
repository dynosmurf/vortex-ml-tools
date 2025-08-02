import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity()
export class PythonCode {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  name!: string;

  @Column('text')
  code!: string;

  @Column({ nullable: true })
  description?: string;

  @Column({ default: 'stopped' })
  status!: 'running' | 'completed' | 'error' | 'stopped';

  @Column('text', { nullable: true })
  output?: string;

  @Column('text', { nullable: true })
  error?: string;

  @Column({ type: 'float', nullable: true })
  executionTime?: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
