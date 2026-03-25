import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runWorkflowExecution } from "@/server/workflow-engine";
import { createTRPCRouter, publicProcedure } from "@/server/trpc";

export const executionRouter = createTRPCRouter({
  list: publicProcedure
    .input(z.object({ workflowId: z.string().optional() }).optional())
    .query(async ({ input }) => {
      return prisma.execution.findMany({
        where: input?.workflowId ? { workflowId: input.workflowId } : undefined,
        include: { steps: true, workflow: true },
        orderBy: { createdAt: "desc" },
        take: 20,
      });
    }),

  trigger: publicProcedure
    .input(
      z.object({
        workflowId: z.string(),
        triggerType: z.string().default("manual"),
        payload: z.record(z.string(), z.unknown()).default({}),
      }),
    )
    .mutation(async ({ input }) => {
      const executionId = await runWorkflowExecution({
        workflowId: input.workflowId,
        triggerType: input.triggerType,
        triggerPayload: input.payload,
      });

      return { executionId };
    }),
});
