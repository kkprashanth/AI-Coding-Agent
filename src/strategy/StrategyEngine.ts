export class StrategyEngine {
    private semanticNoResultCount: Record<string, number> = {};
    private repeatedToolCalls: Record<string, number> = {};
    private toolFailures: Record<string, number> = {};
    private patchFailures: number = 0;

    private reason: "semantic_loop" | "tool_failures" | "patch_failures" | null = null;
    private disableTools: string[] = [];

    public recordSemanticNoResult(query: string) {
        this.semanticNoResultCount[query] = (this.semanticNoResultCount[query] || 0) + 1;
    }

    public recordToolCall(toolName: string, params: any) {
        const signature = `${toolName}:${JSON.stringify(params)}`;
        this.repeatedToolCalls[signature] = (this.repeatedToolCalls[signature] || 0) + 1;
    }

    public recordToolFailure(toolName: string) {
        this.toolFailures[toolName] = (this.toolFailures[toolName] || 0) + 1;
    }

    public recordPatchFailure(filePath: string) {
        this.patchFailures++;
    }

    public shouldSwitchStrategy(): boolean {
        const semanticLoopQuery = Object.keys(this.semanticNoResultCount).find(
            q => this.semanticNoResultCount[q] > 2
        );
        if (semanticLoopQuery) {
            this.reason = "semantic_loop";
            this.disableTools = ['semanticSearch'];
            return true;
        }

        const repeatedToolSignature = Object.keys(this.repeatedToolCalls).find(
            s => this.repeatedToolCalls[s] > 3
        );
        if (repeatedToolSignature) {
            this.reason = "tool_failures"; // Can generalize repeated calls as tool failures or loop protection
            return true;
        }

        if (this.patchFailures > 2) {
            this.reason = "patch_failures";
            return true;
        }

        const failingTool = Object.keys(this.toolFailures).find(
            t => this.toolFailures[t] > 3
        );
        if (failingTool) {
            this.reason = "tool_failures";
            this.disableTools.push(failingTool);
            return true;
        }

        return false;
    }

    public getStrategyAdjustment() {
        return {
            reason: this.reason || "unknown",
            disableTools: this.disableTools,
            injectInstruction: this.reason === 'semantic_loop'
                ? "Stop using semanticSearch. It is returning no results. Consider alternatives like file operations or listing directories."
                : this.reason === 'patch_failures'
                    ? "applyPatch has repeatedly failed. Do not use it again for this file structure context."
                    : "You are stuck repeatedly failing. Do not call the same tool again for this task."
        };
    }

    public isToolDisabled(toolName: string): boolean {
        return this.disableTools.includes(toolName);
    }

    public resetStrategyState() {
        this.reason = null;
        this.disableTools = [];
        this.semanticNoResultCount = {};
        this.repeatedToolCalls = {};
        this.patchFailures = 0;
        this.toolFailures = {};
    }
}
