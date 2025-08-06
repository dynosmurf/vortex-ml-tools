import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ValueTransformer,
} from 'typeorm';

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

@Entity('runs')
export class Run {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 50 })
  sourceType!: 'task' | 'viz';

  @Column({ type: 'integer' })
  sourceId!: number;

  @Column({ type: 'varchar', length: 50 })
  status!: 'running' | 'completed' | 'error' | 'cancelled';

  @Column({ 
    type: 'text',
    transformer: timestampTransformer,
    nullable: false
  })
  startTime!: Date;

  @Column({ 
    type: 'text',
    transformer: timestampTransformer,
    nullable: true
  })
  endTime!: Date | null;

  @Column({ type: 'integer', nullable: true })
  exitCode!: number | null;

  @Column({ type: 'text', nullable: true })
  stdoutPath!: string | null;

  @Column({ type: 'text', nullable: true })
  stderrPath!: string | null;

  @Column({ type: 'text', nullable: true })
  scriptPath!: string | null;

  @Column({ type: 'text', nullable: true })
  errorMessage!: string | null;

  // Execution metadata
  @Column({ type: 'json', nullable: true })
  metadata!: {
    pythonVersion?: string;
    workingDirectory?: string;
    environmentVariables?: Record<string, string>;
    commandArguments?: string[];
  } | null;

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

  // Computed properties
  get duration(): number | null {
    if (!this.endTime) return null;
    return this.endTime.getTime() - this.startTime.getTime();
  }

  get isRunning(): boolean {
    return this.status === 'running';
  }

  get isCompleted(): boolean {
    return ['completed', 'error', 'cancelled'].includes(this.status);
  }
}
