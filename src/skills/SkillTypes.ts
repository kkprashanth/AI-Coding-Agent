import { Tool } from '../types/tools';
import { GraphPlanner } from '../planner/GraphPlanner';

export interface SkillContext {
  registerTool: (tool: Tool) => void;
  augmentPrompt?: (prompt: string) => string;
  decoratePlanner?: (planner: GraphPlanner) => GraphPlanner;
}

export type SkillModule = {
  registerSkill: (ctx: SkillContext) => void;
};
