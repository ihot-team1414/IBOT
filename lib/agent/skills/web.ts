import { webSearchTool, webScrapeTool } from "../tools/web-search";
import type { SkillFactory } from "./types";

export const webSkill: SkillFactory = () => ({
  name: "web",
  description: "Search the web and scrape page content",
  tools: {
    webSearch: webSearchTool,
    webScrape: webScrapeTool,
  },
});
