import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';

const execAsync = promisify(exec);

export type SupportedFramework = 'nextjs' | 'react' | 'vue' | 'express' | 'fastapi';

/**
 * Executes scaffolding commands for a specified framework.
 */
export async function scaffoldProject(framework: SupportedFramework, projectName: string, cwd: string): Promise<{ success: boolean; log: string }> {
    let command = '';

    switch (framework) {
        case 'nextjs':
            command = `npx -y create-next-app@latest ${projectName} --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes`;
            break;
        case 'react':
            command = `npx -y create-vite@latest ${projectName} --template react-ts`;
            break;
        case 'vue':
            command = `npx -y create-vite@latest ${projectName} --template vue-ts`;
            break;
        case 'express':
            command = `mkdir ${projectName} && cd ${projectName} && npm init -y && npm install express && npm install -D typescript @types/node @types/express ts-node && npx tsc --init`;
            break;
        case 'fastapi':
            // Basic python fastapi scaffold
            command = `mkdir ${projectName} && cd ${projectName} && python -m venv venv && .\\venv\\Scripts\\activate && pip install fastapi uvicorn`;
            break;
        default:
            throw new Error(`Framework ${framework} is not supported for automatic scaffolding.`);
    }

    try {
        const { stdout, stderr } = await execAsync(command, { cwd });
        return { success: true, log: stdout + '\n' + stderr };
    } catch (error) {
        return { success: false, log: (error as any).message + '\n' + (error as any).stdout + '\n' + (error as any).stderr };
    }
}
