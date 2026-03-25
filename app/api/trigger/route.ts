import { NextResponse } from "next/server";
import { runWorkflowExecution } from "@/server/workflow-engine";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      workflowId?: string;
      payload?: Record<string, unknown>;
      source?: string;
    };

    if (!body.workflowId) {
      return NextResponse.json({ error: "workflowId is required" }, { status: 400 });
    }

    const executionId = await runWorkflowExecution({
      workflowId: body.workflowId,
      triggerType: body.source ?? "webhook",
      triggerPayload: body.payload ?? {},
    });

    return NextResponse.json({ ok: true, executionId });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}
