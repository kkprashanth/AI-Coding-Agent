const path = require('path');
const fs = require('fs');
const { loadTools, getToolsSchema, executeTool } = require('./dist/src/tools/index.js');
const { logger } = require('./dist/src/utils/logger.js');

async function test() {
    await loadTools(path.join(__dirname, 'dist/src/tools'));

    // Define a dummy tool call from OpenAI
    const toolCall = {
        id: 'test_call',
        name: 'bootstrapProject',
        parameters: {
            framework: 'nextjs',
            projectName: 'test-app'
        }
    };

    const toolContext = { cwd: process.cwd(), logger: logger };

    console.log("Executing tool...");
    const result = await executeTool(toolCall, toolContext);
    console.log("Result:", result);
}

test().catch(console.error);
