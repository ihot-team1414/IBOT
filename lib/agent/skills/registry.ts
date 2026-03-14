import type { ToolSet } from "ai";
import type { SkillFactory, SkillContext, ResolvedSkill } from "./types";
import { slackSkill } from "./slack";
import { webSkill } from "./web";
import { youtubeSkill } from "./youtube";
import { tbaSkill } from "./tba";
import { teamFilesSkill } from "./team-files";

/** The default set of skills available to the agent */
export const defaultSkills: SkillFactory[] = [
  teamFilesSkill,
  slackSkill,
  webSkill,
  youtubeSkill,
  tbaSkill,
];

/** Resolve an array of skill factories into ready-to-use skills */
export async function resolveSkills(
  factories: SkillFactory[],
  context: SkillContext
): Promise<ResolvedSkill[]> {
  return Promise.all(factories.map((factory) => factory(context)));
}

/** Merge the tools from all resolved skills into a single flat record */
export function aggregateTools(skills: ResolvedSkill[]): ToolSet {
  const tools: ToolSet = {};
  for (const skill of skills) {
    for (const [name, tool] of Object.entries(skill.tools)) {
      if (tools[name]) {
        console.warn(
          `[skills] Duplicate tool name "${name}" from skill "${skill.name}" — overwriting`
        );
      }
      tools[name] = tool;
    }
  }
  return tools;
}

/** Concatenate all non-empty skill system prompt segments */
export function aggregateSystemPrompts(skills: ResolvedSkill[]): string {
  return skills
    .map((s) => s.systemPrompt)
    .filter(Boolean)
    .join("\n\n");
}

/** Run cleanup on all skills that define it (errors are logged, not thrown) */
export async function cleanupSkills(skills: ResolvedSkill[]): Promise<void> {
  await Promise.all(
    skills
      .filter((s) => s.cleanup)
      .map(async (s) => {
        try {
          await s.cleanup!();
        } catch (error) {
          console.error(`[skills] Cleanup failed for skill "${s.name}":`, error);
        }
      })
  );
}
