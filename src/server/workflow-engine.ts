import { ExecutionStatus, StepStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type WorkflowNode = {
  id: string;
  type: "trigger" | "action" | "ai";
  label: string;
  config?: Record<string, unknown>;
};

type WorkflowEdge = {
  source: string;
  target: string;
};

type ExecutionContext = {
  trigger: Record<string, unknown>;
  steps: Record<string, unknown>;
};

function topologicalSort(nodes: WorkflowNode[], edges: WorkflowEdge[]) {
  const inDegree = new Map<string, number>();
  const graph = new Map<string, string[]>();

  for (const node of nodes) {
    inDegree.set(node.id, 0);
    graph.set(node.id, []);
  }

  for (const edge of edges) {
    graph.get(edge.source)?.push(edge.target);
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
  }

  const queue = nodes.filter((n) => (inDegree.get(n.id) ?? 0) === 0).map((n) => n.id);
  const sorted: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    sorted.push(current);
    const neighbors = graph.get(current) ?? [];
    for (const next of neighbors) {
      const nextDegree = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextDegree);
      if (nextDegree === 0) queue.push(next);
    }
  }

  if (sorted.length !== nodes.length) {
    throw new Error("Workflow graph contains a cycle.");
  }
  return sorted;
}

async function runNode(node: WorkflowNode, context: ExecutionContext) {
  if (node.type === "trigger") {
    return { acknowledged: true, trigger: context.trigger };
  }

  if (node.type === "ai") {
    const prompt = String(node.config?.prompt ?? "Summarize trigger payload");
    return {
      prompt,
      completion: `MVP mock completion for prompt: ${prompt}`,
    };
  }

  return {
    action: node.label,
    result: "MVP action completed",
  };
}

export async function runWorkflowExecution(input: {
  workflowId: string;
  triggerType: string;
  triggerPayload: Record<string, unknown>;
}) {
  const publishedVersion = await prisma.workflowVersion.findFirst({
    where: { workflowId: input.workflowId, isPublished: true },
    orderBy: { version: "desc" },
  });

  if (!publishedVersion) {
    throw new Error("No published workflow version found.");
  }

  const nodes = JSON.parse(publishedVersion.nodesJson) as WorkflowNode[];
  const edges = JSON.parse(publishedVersion.edgesJson) as WorkflowEdge[];
  const nodeOrder = topologicalSort(nodes, edges);

  const execution = await prisma.execution.create({
    data: {
      workflowId: input.workflowId,
      triggerType: input.triggerType,
      status: ExecutionStatus.RUNNING,
      startedAt: new Date(),
      contextJson: JSON.stringify({ trigger: input.triggerPayload, steps: {} }),
    },
  });

  const context: ExecutionContext = {
    trigger: input.triggerPayload,
    steps: {},
  };

  try {
    for (const nodeId of nodeOrder) {
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) continue;

      const output = await runNode(node, context);
      context.steps[node.id] = output;

      await prisma.executionStep.create({
        data: {
          executionId: execution.id,
          nodeId: node.id,
          nodeType: node.type,
          status: StepStatus.SUCCEEDED,
          inputJson: JSON.stringify(context),
          outputJson: JSON.stringify(output),
        },
      });
    }

    await prisma.execution.update({
      where: { id: execution.id },
      data: {
        status: ExecutionStatus.SUCCEEDED,
        completedAt: new Date(),
        contextJson: JSON.stringify(context),
      },
    });
  } catch (error) {
    await prisma.execution.update({
      where: { id: execution.id },
      data: {
        status: ExecutionStatus.FAILED,
        completedAt: new Date(),
        errorMessage: error instanceof Error ? error.message : "Unknown runtime error",
        contextJson: JSON.stringify(context),
      },
    });
    throw error;
  }

  return execution.id;
}
