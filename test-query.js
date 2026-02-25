const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { loadTools } = require('./dist/src/tools/index.js');
const { queryAI } = require('./dist/src/api/ai.js');
const { loadSystemPrompt } = require('./dist/src/config/systemPrompt.js');

async function test() {
    await loadTools(path.join(__dirname, 'dist/src/tools'));

    const systemMessage = loadSystemPrompt(process.cwd());
    const messages = [
        systemMessage,
        {
            role: 'user',
            content: "Build a landing page for a edtech company using Next.js. Please execute tools step-by-step until the goal is fully achieved. You MUST wait for the tool output after each tool call.\nWhen you are completely done answering, or executing tools, respond with 'TASK_COMPLETED'."
        }
    ];

    console.log("Querying OpenAI...");
    const response = await queryAI(messages);

    console.log("\n--- RESPONSE TEXT ---");
    console.log(response.text);

    console.log("\n--- TOOL CALLS ---");
    console.log(JSON.stringify(response.toolCalls, null, 2));

    console.log("\n--- STOP REASON ---");
    console.log(response.stopReason);
}

test().catch(console.error);
