import { AgentEvents } from '../agent/types';
import { AgentController } from '../agent/AgentController';
import { BaseMode, ModeResult, ModeRunOptions } from './BaseMode';
import { AdvancedContextEngine } from '../context/AdvancedContextEngine';

export class DebugMode extends BaseMode {
  public readonly name = 'debug';

  constructor(
    toolContext: BaseMode['toolContext'],
    eventBus: BaseMode['eventBus'],
    private readonly agentEvents: AgentEvents = {},
  ) {
    super(toolContext, eventBus);
  }

  private extractErrorText(previous?: ModeResult): string {
    if (!previous) return '';
    const parts: string[] = [];

    const errors = previous.state?.errorsEncountered ?? [];
    for (const e of errors) {
      const msg = (e as any)?.message ?? String(e);
      const stack = (e as any)?.stack ?? '';
      parts.push(`${msg}\n${stack}`.trim());
    }

    const lastToolOutput = previous.state?.lastToolOutput;
    if (lastToolOutput) {
      parts.push(String(lastToolOutput));
    }

    return parts.join('\n\n');
  }

  private extractErrorLocations(errorText: string): { filePath: string; line?: number; column?: number }[] {
    if (!errorText) return [];
    const results: { filePath: string; line?: number; column?: number }[] = [];
    const seen = new Set<string>();

    const pattern = /\(?([^\s():]+?\.(?:ts|tsx|js|jsx|tsx|jsx|py|rb|go|java|cs)):(\d+)?:(\d+)?\)?/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(errorText)) !== null) {
      const filePath = match[1];
      const line = match[2] ? Number(match[2]) : undefined;
      const column = match[3] ? Number(match[3]) : undefined;
      if (!seen.has(filePath)) {
        seen.add(filePath);
        results.push({ filePath, line, column });
      }
    }
    return results;
  }

  public async run(goal: string, options?: ModeRunOptions): Promise<ModeResult> {
    const previous = options?.previousResult;
    const errorText = this.extractErrorText(previous);
    const locations = this.extractErrorLocations(errorText);

    this.eventBus.publish('planning', {
      goal,
      mode: this.name,
      reason: 'debug_request',
      hasPreviousFailure: !!previous && !previous.success,
    });

    const contextEngine = new AdvancedContextEngine(this.toolContext.cwd, this.toolContext.logger);
    if (locations.length > 0) {
      for (const loc of locations) {
        contextEngine.pinFile(loc.filePath);
      }
      contextEngine.setOpenEditors(
        locations.map((loc) => ({ filePath: loc.filePath, cursor: loc.line && loc.column ? { line: loc.line, column: loc.column } : undefined })),
      );
    }

    const debugGoal = previous && !previous.success
      ? `DEBUG REQUEST\n\nOriginal goal:\n${goal}\n\nPrevious errors and outputs:\n${errorText || '(none captured)'}\n\nAnalyze the failures, identify the root cause, and apply targeted fixes. Focus on the files mentioned in the stack traces and error messages.`
      : goal;

    const controller = new AgentController(this.toolContext, this.agentEvents, this.eventBus, contextEngine);
    const result = await controller.executeTask(debugGoal);

    return {
      success: result.success,
      state: result.state,
      taskGraph: (controller as any).loopState?.taskGraph ?? null,
      mode: this.name,
    };
  }
}

