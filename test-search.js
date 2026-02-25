const { performSemanticSearch } = require('./dist/src/tools/semantic-search.js');
const { logger } = require('./dist/src/utils/logger.js');

async function main() {
    try {
        console.log("Testing performSemanticSearch...");
        const result = await performSemanticSearch("Next.js project", ".", ".", 5, logger);
        console.log("Success!", result);
    } catch (e) {
        console.error("FAIL:", e);
    }
}
main();
