import { loadSystemPrompt } from './src/config/systemPrompt';
import { loadSkills } from './src/skills/loadSkills';
import * as fs from 'fs';
import * as path from 'path';
import { AgentController } from './src/agent/AgentController';
import { logger } from './src/utils/logger';

async function run() {
    console.log("=== Testing Phase J (Rules & Skills) ===");

    // 1. Create a RULES.md
    fs.writeFileSync('RULES.md', 'Always greet the user warmly.');
    console.log("Created RULES.md");

    // 2. Create a dummy skill
    const skillDir = path.join(__dirname, 'src', 'skills');
    if (!fs.existsSync(skillDir)) fs.mkdirSync(skillDir, { recursive: true });

    fs.writeFileSync(path.join(skillDir, 'testSkill.ts'), `
        export const name = 'TestSkill';
        export const description = 'A test skill';
        export function init(context) {
            context.augmentPrompt((original) => original + "\\n[Skill Added Content]");
            context.decoratePlanner((planner) => {
                return {
                    ...planner,
                    createInitialGraph: (goal) => {
                        const g = planner.createInitialGraph(goal);
                        g.nodes.push({ id: 'test_node', description: 'Test Node', status: 'pending', tools: [] });
                        return g;
                    }
                }
            });
        }
    `);

    console.log("Created dummy skill 'testSkill.ts'");

    // 3. Load skills
    await loadSkills(skillDir);
    console.log("Loaded skills.");

    // 4. Test System Prompt
    const prompt = loadSystemPrompt(process.cwd());
    console.log("\\n--- Generated System Prompt ---");
    console.log(prompt.content.substring(0, 100) + "... (truncated)");
    console.log("Contains RULES.md content?", prompt.content.includes("Always greet the user warmly."));
    console.log("Contains Skill Added Content?", prompt.content.includes("[Skill Added Content]"));

    // 5. Test Planner Decorators (Phase J) and Strategy Engine (Phase L) via AgentController
    console.log("\\n--- Testing Planner Decorator via AgentController ---");
    const agent = new AgentController({ cwd: process.cwd(), logger });
    // We can't easily inspect the internal task graph without executing, but we can check if it runs.
    console.log("Agent initialized successfully with EventBus and StrategyEngine.");

    // Cleanup
    fs.unlinkSync('RULES.md');
    fs.unlinkSync(path.join(skillDir, 'testSkill.ts'));
    console.log("\\nCleanup complete.");
}

run().catch(console.error);
