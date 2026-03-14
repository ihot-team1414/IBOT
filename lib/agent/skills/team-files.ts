import { createTeamFilesToolWithMemory } from "../tools/team-files";
import { saveFilesystemState } from "@/lib/memory";
import type { SkillFactory } from "./types";

export const teamFilesSkill: SkillFactory = async (context) => {
  const { tools, getFiles } = await createTeamFilesToolWithMemory({
    teamId: context.teamId,
  });

  return {
    name: "team-files",
    description:
      "Access the game manual and persistent team notes via a sandboxed filesystem",
    tools: {
      teamFiles: tools.bash,
    },
    async cleanup() {
      console.log(
        "[team-files] Saving filesystem state for team:",
        context.teamId
      );
      try {
        const currentFiles = await getFiles();
        console.log(
          "[team-files] Got files from sandbox:",
          Object.keys(currentFiles)
        );
        await saveFilesystemState(context.teamId, currentFiles);
        console.log("[team-files] State saved successfully");
      } catch (error) {
        console.error("[team-files] Failed to save filesystem state:", error);
      }
    },
  };
};
