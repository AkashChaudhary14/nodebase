import Link from "next/link";
import { prisma } from "@/lib/prisma";

async function createWorkflow(formData: FormData) {
  "use server";

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;

  const user = await prisma.user.upsert({
    where: { email: "demo@nodebase.local" },
    create: { email: "demo@nodebase.local" },
    update: {},
  });

  const workflow = await prisma.workflow.create({
    data: {
      name,
      description: "MVP workflow",
      userId: user.id,
    },
  });

  await prisma.workflowVersion.create({
    data: {
      workflowId: workflow.id,
      version: 1,
      isPublished: true,
      nodesJson: JSON.stringify([
        { id: "trigger_1", type: "trigger", label: "Webhook Trigger" },
        { id: "ai_1", type: "ai", label: "AI Node", config: { prompt: "Summarize input" } },
        { id: "action_1", type: "action", label: "Slack Action" },
      ]),
      edgesJson: JSON.stringify([
        { source: "trigger_1", target: "ai_1" },
        { source: "ai_1", target: "action_1" },
      ]),
    },
  });
}

export default async function HomePage() {
  const workflows = await prisma.workflow.findMany({
    include: {
      executions: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="text-3xl font-bold">Nodebase MVP</h1>
      <p className="mt-2 text-sm text-slate-300">
        Build AI automation workflows and trigger executions through a single runtime.
      </p>

      <section className="mt-8 rounded-xl border border-slate-700 p-4">
        <h2 className="text-lg font-semibold">Create Workflow</h2>
        <form action={createWorkflow} className="mt-3 flex gap-3">
          <input
            className="flex-1 rounded-md border border-slate-600 bg-slate-900 px-3 py-2"
            name="name"
            placeholder="Lead qualification workflow"
          />
          <button className="rounded-md bg-blue-600 px-4 py-2 font-medium">Create</button>
        </form>
      </section>

      <section className="mt-8 rounded-xl border border-slate-700 p-4">
        <h2 className="text-lg font-semibold">Workflows</h2>
        <div className="mt-3 space-y-3">
          {workflows.length === 0 ? (
            <p className="text-slate-400">No workflows yet. Create one to get started.</p>
          ) : (
            workflows.map((workflow) => (
              <div key={workflow.id} className="rounded-md border border-slate-700 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium">{workflow.name}</h3>
                    <p className="text-xs text-slate-400">ID: {workflow.id}</p>
                  </div>
                  <Link className="text-sm text-blue-300 underline" href={`/workflows/${workflow.id}`}>
                    Open
                  </Link>
                </div>
                <p className="mt-2 text-sm text-slate-300">
                  Last execution: {workflow.executions[0]?.status ?? "Never"}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
