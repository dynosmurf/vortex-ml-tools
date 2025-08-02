import { spawn } from 'child_process';
import { z } from 'zod';
import { AppDataSource } from '../data-source.ts';
import { PythonCode } from '../entities/python-code.entity.ts';
import { publicProcedure } from '../utils/trpc.ts';
import { configService } from './config.service.ts';

export interface ExecutionResult {
  output: string;
  error: string;
  executionTime: number;
  status: 'completed' | 'error';
}

export const executePythonCode = async (
  code: string,
  timeout?: number
): Promise<ExecutionResult> => {
  return new Promise(resolve => {
    const startTime = Date.now();
    let output = '';
    let error = '';

    // Get Python executable from configuration
    const pythonExecutable = configService.getPythonExecutable();
    const executionTimeout = timeout || configService.getExecutionTimeout();

    // Create Python process using configured executable
    const pythonProcess = spawn(pythonExecutable, ['-c', code], {
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: executionTimeout,
      cwd: configService.getWorkingDirectory(),
    });

    // Collect stdout
    pythonProcess.stdout.on('data', data => {
      output += data.toString();
    });

    // Collect stderr
    pythonProcess.stderr.on('data', data => {
      error += data.toString();
    });

    // Handle process completion
    pythonProcess.on('close', code => {
      const executionTime = (Date.now() - startTime) / 1000;

      resolve({
        output: output.trim(),
        error: error.trim(),
        executionTime,
        status: code === 0 ? 'completed' : 'error',
      });
    });

    // Handle process error
    pythonProcess.on('error', err => {
      const executionTime = (Date.now() - startTime) / 1000;

      resolve({
        output: output.trim(),
        error: `Process error: ${err.message}`,
        executionTime,
        status: 'error',
      });
    });

    // Handle timeout
    setTimeout(() => {
      if (!pythonProcess.killed) {
        pythonProcess.kill();
        const executionTime = (Date.now() - startTime) / 1000;

        resolve({
          output: output.trim(),
          error: `Execution timeout (${executionTimeout / 1000} seconds)`,
          executionTime,
          status: 'error',
        });
      }
    }, executionTimeout);
  });
};

// Service functions
export const list = async () => {
  try {
    const codeRepository = AppDataSource.getRepository(PythonCode);
    const codeList = await codeRepository.find({
      order: { updatedAt: 'DESC' },
    });
    console.log('???', codeList);
    return codeList;
  } catch (error) {
    console.error('🚨 Error in python-code.service.list:');
    console.error('📝 Error:', error);
    throw error;
  }
};

export const getById = async (id: number) => {
  try {
    const codeRepository = AppDataSource.getRepository(PythonCode);
    const code = await codeRepository.findOne({ where: { id } });
    if (!code) {
      throw new Error('Code not found');
    }
    return code;
  } catch (error) {
    console.error(`🚨 Error in python-code.service.getById(${id}):`);
    console.error('📝 Error:', error);
    throw error;
  }
};

export const create = async (data: {
  name: string;
  code: string;
  description?: string;
}) => {
  try {
    const codeRepository = AppDataSource.getRepository(PythonCode);
    const newCode = codeRepository.create(data);
    return await codeRepository.save(newCode);
  } catch (error) {
    console.error('🚨 Error in python-code.service.create:');
    console.error('📝 Error:', error);
    console.error('📊 Data:', data);
    throw error;
  }
};

export const update = async (
  id: number,
  data: { name?: string; code?: string; description?: string }
) => {
  try {
    const codeRepository = AppDataSource.getRepository(PythonCode);
    await codeRepository.update(id, data);
    return await getById(id);
  } catch (error) {
    console.error(`🚨 Error in python-code.service.update(${id}):`);
    console.error('📝 Error:', error);
    console.error('📊 Data:', data);
    throw error;
  }
};

export const execute = async (id: number) => {
  const codeRepository = AppDataSource.getRepository(PythonCode);

  try {
    const codeEntity = await getById(id);

    // Update status to running
    await codeRepository.update(id, {
      status: 'running',
      output: undefined,
      error: undefined,
    });

    try {
      // Execute the Python code
      const result = await executePythonCode(codeEntity.code);

      // Update with results
      await codeRepository.update(id, {
        status: result.status,
        output: result.output,
        error: result.error,
        executionTime: result.executionTime,
      });

      return await getById(id);
    } catch (executionError) {
      console.error(`🚨 Error executing Python code for ID ${id}:`);
      console.error('📝 Execution Error:', executionError);

      // Update with error
      await codeRepository.update(id, {
        status: 'error',
        error:
          executionError instanceof Error
            ? executionError.message
            : 'Unknown execution error',
        executionTime: 0,
      });

      return await getById(id);
    }
  } catch (error) {
    console.error(`🚨 Error in python-code.service.execute(${id}):`);
    console.error('📝 Error:', error);
    throw error;
  }
};

export const deleteCode = async (id: number) => {
  try {
    const codeRepository = AppDataSource.getRepository(PythonCode);
    const result = await codeRepository.delete(id);
    return result.affected === 1;
  } catch (error) {
    console.error(`🚨 Error in python-code.service.deleteCode(${id}):`);
    console.error('📝 Error:', error);
    throw error;
  }
};

// tRPC procedures
export const pythonCodeService = {
  list: publicProcedure
    .output(
      z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          code: z.string(),
          description: z.string().nullable().optional(),
          status: z.enum(['running', 'completed', 'error', 'stopped']),
          output: z.string().nullable().optional(),
          error: z.string().nullable().optional(),
          executionTime: z.number().nullable().optional(),
          createdAt: z.date(),
          updatedAt: z.date(),
        })
      )
    )
    .query(list),

  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(
      z.object({
        id: z.number(),
        name: z.string(),
        code: z.string(),
        description: z.string().nullable().optional(),
        status: z.enum(['running', 'completed', 'error', 'stopped']),
        output: z.string().nullable().optional(),
        error: z.string().nullable().optional(),
        executionTime: z.number().nullable().optional(),
        createdAt: z.date(),
        updatedAt: z.date(),
      })
    )
    .query(async ({ input }) => getById(input.id)),

  create: publicProcedure
    .input(
      z.object({
        name: z.string().min(1),
        code: z.string().min(1),
        description: z.string().optional(),
      })
    )
    .output(
      z.object({
        id: z.number(),
        name: z.string(),
        code: z.string(),
        description: z.string().nullable().optional(),
        status: z.enum(['running', 'completed', 'error', 'stopped']),
        output: z.string().nullable().optional(),
        error: z.string().nullable().optional(),
        executionTime: z.number().nullable().optional(),
        createdAt: z.date(),
        updatedAt: z.date(),
      })
    )
    .mutation(async ({ input }) => create(input)),

  update: publicProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().optional(),
        code: z.string().optional(),
        description: z.string().optional(),
      })
    )
    .output(
      z.object({
        id: z.number(),
        name: z.string(),
        code: z.string(),
        description: z.string().nullable().optional(),
        status: z.enum(['running', 'completed', 'error', 'stopped']),
        output: z.string().nullable().optional(),
        error: z.string().nullable().optional(),
        executionTime: z.number().nullable().optional(),
        createdAt: z.date(),
        updatedAt: z.date(),
      })
    )
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      return update(id, data);
    }),

  execute: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(
      z.object({
        id: z.number(),
        name: z.string(),
        code: z.string(),
        description: z.string().nullable().optional(),
        status: z.enum(['running', 'completed', 'error', 'stopped']),
        output: z.string().nullable().optional(),
        error: z.string().nullable().optional(),
        executionTime: z.number().nullable().optional(),
        createdAt: z.date(),
        updatedAt: z.date(),
      })
    )
    .mutation(async ({ input }) => execute(input.id)),

  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => deleteCode(input.id)),
};
