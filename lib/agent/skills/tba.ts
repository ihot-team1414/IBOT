import { tbaTools } from "../tools/tba";
import type { SkillFactory } from "./types";

export const tbaSkill: SkillFactory = () => ({
  name: "tba",
  description: "Query The Blue Alliance for FRC competition data",
  tools: tbaTools,
});
