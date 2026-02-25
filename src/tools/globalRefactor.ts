import { Tool, ToolContext, ToolParameters } from '../types/tools';
import { RefactorEngine } from '../refactor/RefactorEngine';

/**
 * Tool for executing global project refactoring across multiple files at once.
 */
export const tool: Tool = {
    name: 'globalRefactor',
    description:
        'Executes a safe, multi-file global refactor. The engine reads the files in scope, asks an internal AI model to generate atomic diffs, applies them all, runs the project build/verification command, and automatically REVERTS ALL CHANGES if the build fails. Use this for project-wide structural updates.',
    parameterSchema: {
        type: 'object',
        properties: {
            goal: {
                type: 'string',
                description: 'The natural language description of the refactoring goal (e.g. "Rename `foo` to `bar` across the authentication layer").',
            },
            scopePaths: {
                type: 'array',
                items: { type: 'string' },
                description: 'List of relative file paths to include in the refactor scope.',
            },
            verificationCommand: {
                type: 'string',
                description: 'Optional shell command to verify the refactor. Defaults to `npm run build`.',
            },
        },
        required: ['goal', 'scopePaths'],
    },
    requiresPermission: true,
    execute: async (parameters: ToolParameters, context: ToolContext): Promise<any> => {
        const { goal, scopePaths, verificationCommand } = parameters as { goal: string; scopePaths: string[]; verificationCommand?: string };

        context.logger.logAction('Global Refactor Request', { goal, scopeSize: scopePaths.length });

        try {
            const engine = new RefactorEngine();

            context.logger.logAction(`Generating global edits... this may take a moment depending on scope.`);
            const edits = await engine.generateGlobalEdits(goal, scopePaths);

            context.logger.logAction(`Applying and verifying ${edits.length} edits...`);
            const result = await engine.applyEditsAndVerify(edits, verificationCommand);

            return {
                success: result.success,
                editsAttempted: edits.length,
                log: result.log
            };
        } catch (error) {
            context.logger.logError(error as Error, 'Global refactor tool failed critically');
            throw error;
        }
    },
};
