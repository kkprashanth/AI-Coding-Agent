import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Interrogates a project structure to see if it was bootstrapped successfully.
 */
export async function verifyProjectStructure(projectPath: string): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    if (!fs.existsSync(projectPath)) {
        return { valid: false, errors: ['Project directory does not exist.'] };
    }

    // Basic checks
    const hasPackageJson = fs.existsSync(path.join(projectPath, 'package.json'));
    const hasRequirements = fs.existsSync(path.join(projectPath, 'requirements.txt'));
    const hasPyproject = fs.existsSync(path.join(projectPath, 'pyproject.toml'));

    if (!hasPackageJson && !hasRequirements && !hasPyproject) {
        // Maybe express or fastapi didn't create these explicitly, but we check for general files
        const files = fs.readdirSync(projectPath);
        if (files.length === 0) {
            errors.push('Project directory is empty.');
        }
    }

    if (hasPackageJson) {
        const hasNodeModules = fs.existsSync(path.join(projectPath, 'node_modules'));
        if (!hasNodeModules) {
            errors.push('node_modules not found. Dependencies might not be installed.');
        }
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

/**
 * Attempts to autofix basic project errors, such as running install inside the directory.
 */
export async function autoFixProject(projectPath: string, errors: string[]): Promise<{ log: string }> {
    let log = 'Autofix attempts:\\n';

    const hasPackageJson = fs.existsSync(path.join(projectPath, 'package.json'));
    if (hasPackageJson && errors.some(e => e.includes('node_modules'))) {
        try {
            log += 'Running npm install...\\n';
            const { stdout, stderr } = await execAsync('npm install', { cwd: projectPath });
            log += stdout + '\\n' + stderr + '\\n';
        } catch (e: any) {
            log += 'Failed npm install: ' + e.message + '\\n';
        }
    }

    return { log };
}
