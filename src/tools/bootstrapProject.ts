import * as path from 'path';
import { Tool, ToolContext, ToolParameters } from '../types/tools';
import { scaffoldProject, SupportedFramework } from '../agent/bootstrap/scaffoldProject';
import { verifyProjectStructure, autoFixProject } from '../agent/bootstrap/verifyProject';

/**
 * Tool for scaffolding a new project using an official framework CLI.
 */
export const tool: Tool = {
    name: 'bootstrapProject',
    description:
        'Initializes a new project directory with a chosen framework (nextjs, react, vue, express, fastapi). It runs the official scafolding CLI, verifies the creation, and attempts to install dependencies if skipped.',
    parameterSchema: {
        type: 'object',
        properties: {
            framework: {
                type: 'string',
                description: 'The framework to initialize (nextjs, react, vue, express, fastapi).',
                enum: ['nextjs', 'react', 'vue', 'express', 'fastapi'],
            },
            projectName: {
                type: 'string',
                description: 'The name of the project folder to create.',
            },
        },
        required: ['framework', 'projectName'],
    },
    requiresPermission: true,
    execute: async (parameters: ToolParameters, context: ToolContext): Promise<any> => {
        const framework = parameters.framework as SupportedFramework;
        const { projectName } = parameters;
        const cwd = context.cwd;

        context.logger.logAction('Bootstrap Project', { framework, projectName });

        try {
            context.logger.logAction(`Scaffolding ${framework} project in ${projectName}...`);
            const scaffoldResult = await scaffoldProject(framework, projectName, cwd);

            const targetDir = path.join(cwd, projectName);

            context.logger.logAction(`Verifying project structure...`);
            const verifyResult = await verifyProjectStructure(targetDir);

            let fixLog = '';
            if (!verifyResult.valid) {
                context.logger.logAction(`Project verification flagged missing items. Attempting autofix...`);
                const fixResult = await autoFixProject(targetDir, verifyResult.errors);
                fixLog = fixResult.log;
            }

            return {
                success: scaffoldResult.success,
                scaffoldLog: scaffoldResult.log,
                verifyLog: verifyResult.errors.length === 0 ? 'Verification passed.' : `Missing: ${verifyResult.errors.join(', ')}`,
                fixLog,
                path: targetDir
            };
        } catch (error) {
            context.logger.logError(error as Error, 'Failed to bootstrap project');
            throw error;
        }
    },
};
