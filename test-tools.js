const { loadTools, getToolsSchema } = require('./dist/src/tools/index.js');
const path = require('path');

async function test() {
    await loadTools(path.join(__dirname, 'dist/src/tools'));
    const schema = getToolsSchema();
    console.log(`Tools loaded: ${schema.length}`);
    console.log(schema.map(t => t.function.name).join(', '));
}

test();
