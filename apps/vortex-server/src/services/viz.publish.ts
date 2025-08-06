import { observable } from '@trpc/server/observable';
import { z } from 'zod';
import { vizEventEmitter } from '../utils/event-emitter';
import { publicProcedure } from '../utils/trpc';
import {
  vizSchema,
  createVizSchema,
  updateVizSchema,
  getVizService,
} from './viz.service';

export const vizServiceTrpc = {
  list: publicProcedure
    .output(z.array(vizSchema))
    .query(async () => getVizService().list()),

  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(vizSchema.nullable())
    .query(async ({ input }) => getVizService().getById(input)),

  /*
  TODO: re-enable this when the viz HTML generation is implemented
  getVizHtml: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(z.object({ html: z.string().nullable() }))
    .query(async ({ input }) => vizService.getVizHtml(input)),
    */

  create: publicProcedure
    .input(createVizSchema)
    .output(vizSchema)
    .mutation(async ({ input }) => getVizService().create(input)),

  update: publicProcedure
    .input(updateVizSchema)
    .output(vizSchema)
    .mutation(async ({ input }) => getVizService().update(input)),

  createNewVersion: publicProcedure
    .input(
      z.object({
        frozenVizId: z.number(),
        updates: z.object({
          name: z.string().optional(),
          description: z.string().optional(),
          script: z.string().optional(),
          tags: z.array(z.string()).optional(),
        }),
      })
    )
    .output(vizSchema)
    .mutation(async ({ input }) => getVizService().createNewVersion(input)),

  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ input }) => getVizService().deleteViz(input)),

  execute: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(
      z.object({
        success: z.boolean(),
        runId: z.number(),
        message: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const run = await getVizService().execute(input);
      return {
        success: true,
        runId: run.id,
        message: `Run ${run.id} started for viz ${input.id}`,
      };
    }),

  // Subscription for real-time execution updates
  onExecutionUpdate: publicProcedure
    .input(z.object({ vizId: z.number() }))
    .subscription(({ input }) => {
      console.log(`🔔 New subscription for viz ${input.vizId}`);

      return observable<{
        type: 'status' | 'output' | 'error' | 'completed';
        data: {
          status?: 'executing' | 'completed' | 'error';
          output?: string;
          error?: string;
          html?: string;
          htmlFilePath?: string;
        };
        timestamp: Date;
      }>(emit => {
        console.log(`📡 Setting up observer for viz ${input.vizId}`);

        const unsubscribe = vizEventEmitter.subscribeToViz(
          input.vizId,
          event => {
            console.log(
              `📨 Emitting event for viz ${input.vizId}:`,
              event.type
            );
            emit.next({
              type: event.type,
              data: event.data,
              timestamp: event.timestamp,
            });
          }
        );

        return () => {
          console.log(`🔕 Unsubscribing from viz ${input.vizId}`);
          unsubscribe();
        };
      });
    }),
};
