import { createHash } from "node:crypto";
import { slack } from "./client";

export type CanvasTodo = {
  id: string;
  text: string;
  completed: boolean;
};

export type CanvasTodoList = {
  id: string;
  title: string;
  url?: string;
  updatedAt?: number;
  todos: CanvasTodo[];
};

type SlackCanvasFile = {
  id?: string;
  title?: string;
  name?: string;
  permalink?: string;
  edit_timestamp?: number | null;
  updated?: number;
  contents?: string;
  plain_text?: string;
  preview_plain_text?: string;
};

type CanvasLookupResponse = {
  ok: boolean;
  error?: string;
  sections?: Array<{ id?: string }>;
};

function configuredCanvases(): Array<{ id: string; label?: string }> {
  return (process.env.IHOT_COMMAND_CANVASES || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const separator = entry.lastIndexOf(":");
      if (separator <= 0) return { id: entry };
      return {
        label: entry.slice(0, separator).trim() || undefined,
        id: entry.slice(separator + 1).trim(),
      };
    })
    .filter((entry) => /^F[A-Z0-9]+$/i.test(entry.id));
}

function normalizeTodoText(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/\\([\\`*{}[\]()#+\-.!_>])/g, "$1")
    .trim();
}

function todoId(canvasId: string, text: string, occurrence: number): string {
  return `${canvasId}:${createHash("sha256")
    .update(`${normalizeTodoText(text)}:${occurrence}`)
    .digest("hex")
    .slice(0, 16)}`;
}

export function parseCanvasTodos(canvasId: string, content: string): CanvasTodo[] {
  const occurrences = new Map<string, number>();
  const todos: CanvasTodo[] = [];

  for (const line of content.split(/\r?\n/)) {
    const markdown = line.match(/^\s*(?:[-*+]\s*)?\[([ xX])\]\s+(.+?)\s*$/);
    const symbol = line.match(/^\s*(?:[-*+]\s*)?([☐☑✅])\s+(.+?)\s*$/u);
    if (!markdown && !symbol) continue;

    const text = normalizeTodoText(markdown?.[2] ?? symbol?.[2] ?? "");
    if (!text) continue;

    const occurrence = occurrences.get(text) ?? 0;
    occurrences.set(text, occurrence + 1);
    todos.push({
      id: todoId(canvasId, text, occurrence),
      text,
      completed: markdown ? markdown[1].toLowerCase() === "x" : symbol?.[1] !== "☐",
    });
  }

  return todos;
}

function assertConfiguredCanvas(canvasId: string): { id: string; label?: string } {
  const canvas = configuredCanvases().find((entry) => entry.id === canvasId);
  if (!canvas) throw new Error("canvas_not_configured");
  return canvas;
}

async function loadCanvas(canvas: { id: string; label?: string }): Promise<CanvasTodoList> {
  const result = await slack.files.info({ file: canvas.id });
  const file = result.file as SlackCanvasFile | undefined;
  if (!file?.id) throw new Error("canvas_not_found");

  const content = file.plain_text || file.contents || file.preview_plain_text || "";
  return {
    id: file.id,
    title: canvas.label || file.title || file.name || "Slack Canvas",
    url: file.permalink,
    updatedAt: file.edit_timestamp ?? file.updated,
    todos: parseCanvasTodos(file.id, content),
  };
}

export async function listCanvasTodos(): Promise<CanvasTodoList[]> {
  const canvases = configuredCanvases();
  if (!canvases.length) throw new Error("canvases_not_configured");
  return Promise.all(canvases.map(loadCanvas));
}

function escapeSlackMarkdown(text: string): string {
  return text.replace(/[&<>]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[character]!);
}

export async function setCanvasTodoCompleted(input: {
  canvasId: string;
  text: string;
  completed: boolean;
}): Promise<CanvasTodo> {
  assertConfiguredCanvas(input.canvasId);
  const text = normalizeTodoText(input.text);
  if (!text || text.length > 500) throw new Error("invalid_todo_text");

  const lookup = (await slack.apiCall("canvases.sections.lookup", {
    canvas_id: input.canvasId,
    criteria: { contains_text: text },
  })) as CanvasLookupResponse;
  const sectionIds = (lookup.sections || []).flatMap((section) => section.id ? [section.id] : []);

  if (!lookup.ok) throw new Error(lookup.error || "canvas_lookup_failed");
  if (!sectionIds.length) throw new Error("canvas_todo_not_found");
  if (sectionIds.length > 1) throw new Error("canvas_todo_ambiguous");

  await slack.apiCall("canvases.edit", {
    canvas_id: input.canvasId,
    changes: [{
      operation: "replace",
      section_id: sectionIds[0],
      document_content: {
        type: "markdown",
        markdown: `- [${input.completed ? "x" : " "}] ${escapeSlackMarkdown(text)}\n`,
      },
    }],
  });

  return {
    id: todoId(input.canvasId, text, 0),
    text,
    completed: input.completed,
  };
}
