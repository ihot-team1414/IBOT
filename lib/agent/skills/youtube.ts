import { youtubeVideoTool } from "../tools/youtube-video";
import type { SkillFactory } from "./types";

export const youtubeSkill: SkillFactory = () => ({
  name: "youtube",
  description: "Watch and analyze YouTube videos",
  tools: {
    youtubeVideo: youtubeVideoTool,
  },
});
