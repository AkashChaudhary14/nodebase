import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createTRPCRouter, publicProcedure } from "@/server/trpc";

const nodeSchema = z.object({
  id: z.string(),
  type: z.enum(["trigger", "action", "ai"]),
  label: z.string(),
  config: z.record(z.string(), z.unknown()).optional(),
});

const edgeSchema = z.object({
  source: z.string(),
  target: z.string(),
});

export const workflowRouter = createTRPCRouter({
  list: publicProcedure.query(async () => {
    return prisma.workflow.findMany({
      include: {
        versions: {
          orderBy: { version: "desc" },
          take: 1,
        },
      },
      orderBy: { updatedAt: "desc" },
    });
  }),

  create: publicProcedure
    .input(
      z.object({
        name: z.string().min(2),
        description: z.string().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const user = await prisma.user.upsert({
        where: { email: "demo@nodebase.local" },
        create: { email: "demo@nodebase.local" },
        update: {},
      });

      const workflow = await prisma.workflow.create({
        data: {
          name: input.name,
          description: input.description,
          userId: user.id,
        },
      });

      const starterNodes = [
        { id: "trigger_1", type: "trigger", label: "Webhook Trigger" },
        { id: "ai_1", type: "ai", label: "AI Processor", config: { prompt: "Classify incoming payload" } },
        { id: "action_1", type: "action", label: "Notify Slack" },
      ];
      const starterEdges = [
        { source: "trigger_1", target: "ai_1" },
        { source: "ai_1", target: "action_1" },
      ];

      await prisma.workflowVersion.create({
        data: {
          workflowId: workflow.id,
          version: 1,
          nodesJson: JSON.stringify(starterNodes),
          edgesJson: JSON.stringify(starterEdges),
          isPublished: true,
        },
      });

      return workflow;
    }),

  updateDefinition: publicProcedure
    .input(
      z.object({
        workflowId: z.string(),
        nodes: z.array(nodeSchema),
        edges: z.array(edgeSchema),
        publish: z.boolean().default(true),
      }),
    )
    .mutation(async ({ input }) => {
      const latest = await prisma.workflowVersion.findFirst({
        where: { workflowId: input.workflowId },
        orderBy: { version: "desc" },
      });

      const version = (latest?.version ?? 0) + 1;

      return prisma.workflowVersion.create({
        data: {
          workflowId: input.workflowId,
          version,
          nodesJson: JSON.stringify(input.nodes),
          edgesJson: JSON.stringify(input.edges),
          isPublished: input.publish,
        },
      });
    }),
});
