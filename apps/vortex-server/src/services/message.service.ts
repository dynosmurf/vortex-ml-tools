import { z } from 'zod';
import { AppDataSource } from '../data-source.ts';
import { Message } from '../entities/message.entity.ts';
import { publicProcedure } from '../utils/trpc.ts';

export const list = async () => {
  try {
    const messageRepository = AppDataSource.getRepository(Message);
    const messageList = await messageRepository.find();
    return messageList;
  } catch (error) {
    console.error('🚨 Error in message.service.list:');
    console.error('📝 Error:', error);
    throw error;
  }
};

export const messageService = {
  list: publicProcedure
    .output(z.array(z.object({ id: z.number(), text: z.string() })))
    .query(list),
};
