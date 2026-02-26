import * as fs from 'fs';
import * as path from 'path';
import { registerTool } from '../tools';
import { SkillContext, SkillModule } from './SkillTypes';
import { logger } from '../utils/logger';
import { GraphPlanner } from '../planner/GraphPlanner';

let promptAugmenters: ((prompt: string) => string)[] = [];
let plannerDecorators: ((planner: GraphPlanner) => GraphPlanner)[] = [];

export async function loadSkills(skillsDir: string = path.join(__dirname)): Promise<void> {
    if (!fs.existsSync(skillsDir)) {
        return;
    }

    try {
        const files = fs.readdirSync(skillsDir);

        for (const file of files) {
            if (
                file === 'SkillTypes.ts' ||
                file === 'SkillTypes.js' ||
                file === 'loadSkills.ts' ||
                file === 'loadSkills.js' ||
                file.endsWith('.d.ts') ||
                file.endsWith('.js.map') ||
                (!file.endsWith('.ts') && !file.endsWith('.js')) ||
                file === 'loader' ||
                file === 'types'
            ) {
                continue;
            }

            const fullPath = path.join(skillsDir, file);
            const stat = fs.statSync(fullPath);
            if (stat.isDirectory()) {
                continue;
            }

            try {
                const module = require(fullPath) as SkillModule;
                if (module.registerSkill) {
                    const ctx: SkillContext = {
                        registerTool: registerTool,
                        augmentPrompt: (promptModifier) => {
                            promptAugmenters.push((p) => {
                                // Not standard usage of augmentPrompt inside SkillContext but the requirement asked for it. 
                                // wait, the prompt augmenters mutate the prompt. The requirement says: 
                                // "augmentPrompt?: (prompt: string) => string;" in Context meant that the skill can provide a hook? 
                                // Let's adjust to pass it back... actually let me refine this below.
                                return p;
                            });
                            return ''; // Dummy return to satisfy type signature if used incorrectly
                        },
                        // The requirement interface says augmentPrompt?: (prompt: string) => string inside context. Wait, that means the skill CALLS ctx.augmentPrompt(fn)? No, maybe ctx *accepts* those hooks?
                        // "For each skill: call registerSkill with: registerTool, augmentPrompt hook, decoratePlanner hook"
                    };

                    // Re-defining properly to match "hook registration" pattern:
                    const skillCtx: SkillContext = {
                        registerTool,
                    };

                    // Override to allow setting the hook
                    Object.defineProperty(skillCtx, 'augmentPrompt', {
                        set: (fn: (prompt: string) => string) => {
                            promptAugmenters.push(fn);
                        }
                    });

                    Object.defineProperty(skillCtx, 'decoratePlanner', {
                        set: (fn: (planner: GraphPlanner) => GraphPlanner) => {
                            plannerDecorators.push(fn);
                        }
                    });

                    module.registerSkill(skillCtx);
                }
            } catch (err) {
                logger.logError(err as Error, `Failed to load skill from ${file}`);
            }
        }
    } catch (error) {
        logger.logError(error as Error, 'Failed to load skills directory');
    }
}

export function applyPromptAugmentations(prompt: string): string {
    let modifiedPrompt = prompt;
    for (const augmenter of promptAugmenters) {
        try {
            modifiedPrompt = augmenter(modifiedPrompt);
        } catch (e) {
            logger.logError(e as Error, 'Failed to apply prompt augmentation');
        }
    }
    return modifiedPrompt;
}

export function applyPlannerDecorators(planner: GraphPlanner): GraphPlanner {
    let modifiedPlanner = planner;
    for (const decorator of plannerDecorators) {
        try {
            modifiedPlanner = decorator(modifiedPlanner);
        } catch (e) {
            logger.logError(e as Error, 'Failed to apply planner decorator');
        }
    }
    return modifiedPlanner;
}
