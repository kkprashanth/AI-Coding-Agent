const path = require('path');
try {
    const cwd = process.cwd();
    const codebase = 'C:\\Users\\Admin\\Desktop\\New folder (6)';
    const joined = path.join(cwd, '.forq', 'embeddings', codebase);
    console.log("Joined:", joined);
    const fs = require('fs');
    fs.mkdirSync(joined, { recursive: true });
    console.log("Mkdir success!");
} catch (e) {
    console.error("Error:", e);
}
