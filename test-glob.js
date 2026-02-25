const glob = require('glob');
const path = require('path');

const codebasePath = path.resolve(process.cwd(), '.');
console.log('Scanning:', codebasePath);

const pattern = '**/*.{js,ts,jsx,tsx,py,java,c,cpp,rb,go,rs,php,html,css,scss,md,json}';
const ignore = ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/build/**'];

const files = glob.sync(pattern, {
    cwd: codebasePath,
    ignore: ignore,
    absolute: true,
    nodir: true
});

console.log(`Found ${files.length} files.`);
if (files.length > 0) {
    console.log('Sample:', files.slice(0, 3));
}
