import {
  slackSearchTool,
  slackChannelHistoryTool,
  slackListChannelsTool,
} from "../tools/slack-search";
import type { SkillFactory } from "./types";

export const slackSkill: SkillFactory = () => ({
  name: "slack",
  description: "Search and browse the team's Slack workspace",
  tools: {
    slackSearch: slackSearchTool,
    slackChannelHistory: slackChannelHistoryTool,
    slackListChannels: slackListChannelsTool,
  },
});
