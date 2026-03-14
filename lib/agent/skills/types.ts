import type { ToolSet } from "ai";

export interface SkillContext {
  teamId: string;
}

export interface ResolvedSkill {
  name: string;
  description: string;
  tools: ToolSet;
  /** Additional system prompt segment contributed by this skill */
  systemPrompt?: string;
  /** Called after the agent run completes (success or failure) to persist state or release resources */
  cleanup?: () => Promise<void>;
}

/**
 * A skill factory produces a resolved skill given runtime context.
 * Can be synchronous for stateless skills or async for skills that need initialization.
 */
export type SkillFactory = (
  context: SkillContext
) => ResolvedSkill | Promise<ResolvedSkill>;
