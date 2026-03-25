import { createTRPCRouter } from "@/server/trpc";
import { executionRouter } from "@/server/routers/execution";
import { workflowRouter } from "@/server/routers/workflow";

export const appRouter = createTRPCRouter({
  workflow: workflowRouter,
  execution: executionRouter,
});

export type AppRouter = typeof appRouter;
