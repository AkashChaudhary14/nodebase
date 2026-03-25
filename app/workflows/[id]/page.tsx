import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

async function triggerWorkflow(formData: FormData) {
  "use server";
  const workflowId = String(formData.get("workflowId") ?? "");

  await fetch(`${process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000"}/api/trigger`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      workflowId,
      source: "manual-ui",
      payload: {
        sample: "MVP payload",
        createdAt: new Date().toISOString(),
      },
    }),
    cache: "no-store",
  });
}

export default async function WorkflowDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workflow = await prisma.workflow.findUnique({
    where: { id },
    include: {
      versions: { orderBy: { version: "desc" }, take: 1 },
      executions: {
        include: { steps: true },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });

  if (!workflow) return notFound();

  const latestVersion = workflow.versions[0];
  const nodes = latestVersion ? (JSON.parse(latestVersion.nodesJson) as Array<{ id: string; label: string; type: string }>) : [];
  const edges = latestVersion ? (JSON.parse(latestVersion.edgesJson) as Array<{ source: string; target: string }>) : [];

  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="text-2xl font-bold">{workflow.name}</h1>
      <p className="mt-2 text-slate-300">Workflow runtime and execution history</p>

      <section className="mt-6 rounded-xl border border-slate-700 p-4">
        <h2 className="font-semibold">Definition</h2>
        <p className="text-xs text-slate-400">Version {latestVersion?.version ?? "-"}</p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="rounded-md border border-slate-700 p-3">
            <h3 className="text-sm font-medium">Nodes</h3>
            <ul className="mt-2 space-y-1 text-sm text-slate-300">
              {nodes.map((node) => (
                <li key={node.id}>
                  {node.label} ({node.type})
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-md border border-slate-700 p-3">
            <h3 className="text-sm font-medium">Edges</h3>
            <ul className="mt-2 space-y-1 text-sm text-slate-300">
              {edges.map((edge, idx) => (
                <li key={idx}>
                  {edge.source} → {edge.target}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-xl border border-slate-700 p-4">
        <h2 className="font-semibold">Trigger Execution</h2>
        <form action={triggerWorkflow} className="mt-3">
          <input type="hidden" name="workflowId" value={workflow.id} />
          <button className="rounded-md bg-emerald-600 px-4 py-2 font-medium">Run Workflow</button>
        </form>
      </section>

      <section className="mt-6 rounded-xl border border-slate-700 p-4">
        <h2 className="font-semibold">Recent Executions</h2>
        <div className="mt-3 space-y-3">
          {workflow.executions.length === 0 ? (
            <p className="text-slate-400">No executions yet.</p>
          ) : (
            workflow.executions.map((exec) => (
              <div key={exec.id} className="rounded-md border border-slate-700 p-3">
                <p className="text-sm">
                  <span className="font-medium">Status:</span> {exec.status}
                </p>
                <p className="text-xs text-slate-400">Trigger: {exec.triggerType}</p>
                <p className="text-xs text-slate-400">Steps: {exec.steps.length}</p>
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
