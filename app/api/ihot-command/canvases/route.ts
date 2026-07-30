import { NextResponse } from "next/server";
import { isIhotCommandRequestAuthorized } from "@/lib/ihot-command/auth";
import { listCanvasTodos, setCanvasTodoCompleted } from "@/lib/slack/canvases";

function statusFor(error: unknown): number {
  const message = error instanceof Error ? error.message : "unknown_error";
  if (message === "canvases_not_configured") return 503;
  if (message === "canvas_not_configured" || message === "canvas_todo_not_found") return 404;
  if (message === "canvas_todo_ambiguous") return 409;
  if (message === "invalid_todo_text") return 400;
  return 502;
}

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "slack_canvas_request_failed";
  console.error("IHOT Command Canvas request failed:", error);
  return NextResponse.json({ error: message }, { status: statusFor(error) });
}

export async function GET(request: Request) {
  if (!isIhotCommandRequestAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json({ canvases: await listCanvasTodos() });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  if (!isIhotCommandRequestAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const input = body as { canvasId?: unknown; text?: unknown; completed?: unknown };
  if (typeof input.canvasId !== "string" || typeof input.text !== "string" || typeof input.completed !== "boolean") {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  try {
    const todo = await setCanvasTodoCompleted({
      canvasId: input.canvasId,
      text: input.text,
      completed: input.completed,
    });
    return NextResponse.json({ todo });
  } catch (error) {
    return errorResponse(error);
  }
}
