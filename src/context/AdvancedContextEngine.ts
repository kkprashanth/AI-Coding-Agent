import * as fs from 'fs';
import * as path from 'path';
import { Logger } from '../utils/logger';
import { performSemanticSearch } from '../tools/semantic-search';
import { ToolCall, ToolResult } from '../types/tools';

export interface EditorLocation {
  filePath: string; // absolute path
  cursor?: { line: number; column: number };
}

export interface AdvancedContextOptions {
  /** Maximum tokens budget for context (approx heuristic). */
  maxContextTokens?: number;
  /** Max semantic snippets to include. */
  semanticTopK?: number;
  /** Whether to include semantic search in context. */
  includeSemantic?: boolean;
}

type SemanticCacheEntry = {
  query: string;
  createdAt: number;
  results: { filePath: string; snippet: string; similarity: number }[];
  empty: boolean;
};

/**
 * Advanced context engine (Phase D).
 * Combines:
 * - semantic search results (cached)
 * - open editor files (if provided by host)
 * - recently edited files (tracked via tool calls)
 * - error-related files (tracked via tool call failures)
 * - pinned files (API exists; host can wire later)
 *
 * It also tracks repeated semantic-search no-result cycles and provides
 * stronger guidance to avoid infinite semantic search loops.
 */
export class AdvancedContextEngine {
  private static readonly CHARS_PER_TOKEN = 4;
  private readonly maxContextTokens: number;
  private readonly semanticTopK: number;

  private openEditors: EditorLocation[] = [];
  private pinnedFiles: Set<string> = new Set(); // absolute paths
  private recentEdits: string[] = []; // absolute paths, most-recent-first
  private recentErrors: string[] = []; // absolute paths, most-recent-first

  private semanticCache: Map<string, SemanticCacheEntry> = new Map();
  private semanticNoResultCount = 0;
  private lastSemanticQuery: string | null = null;

  private dirtyDelta = false;

  constructor(
    private readonly cwd: string,
    private readonly logger: Logger,
    options: AdvancedContextOptions = {},
  ) {
    this.maxContextTokens = options.maxContextTokens ?? 12000;
    this.semanticTopK = options.semanticTopK ?? 5;
  }

  public setOpenEditors(openEditors: EditorLocation[]) {
    // Keep only unique absolute paths.
    const seen = new Set<string>();
    this.openEditors = [];
    for (const e of openEditors || []) {
      const abs = path.isAbsolute(e.filePath) ? e.filePath : path.resolve(this.cwd, e.filePath);
      if (seen.has(abs)) continue;
      seen.add(abs);
      this.openEditors.push({ ...e, filePath: abs });
    }
    this.dirtyDelta = true;
  }

  public pinFile(filePath: string) {
    const abs = path.isAbsolute(filePath) ? filePath : path.resolve(this.cwd, filePath);
    this.pinnedFiles.add(abs);
    this.dirtyDelta = true;
  }

  public unpinFile(filePath: string) {
    const abs = path.isAbsolute(filePath) ? filePath : path.resolve(this.cwd, filePath);
    this.pinnedFiles.delete(abs);
    this.dirtyDelta = true;
  }

  public recordToolExecution(toolCall: ToolCall, toolResult: ToolResult) {
    try {
      const toolName = toolCall.name;
      const params = toolCall.parameters || {};

      // Track file-affecting tools
      if (toolName === 'editFile' || toolName === 'createFile' || toolName === 'deleteFile') {
        const rel = params.filePath as string | undefined;
        if (rel) {
          const abs = path.resolve(this.cwd, rel);
          if (toolResult.success) {
            this.pushRecent(this.recentEdits, abs, 10);
          } else {
            this.pushRecent(this.recentErrors, abs, 10);
          }
          this.dirtyDelta = true;
        }
      }

      // Track semantic search loop patterns
      if (toolName === 'semanticSearch') {
        const query = (params.query as string | undefined) || '';
        const res = toolResult.result;

        const isNoResults =
          typeof res === 'string' && res.toLowerCase().includes('no results found');

        if (query) {
          this.lastSemanticQuery = query;
        }

        if (isNoResults) {
          this.semanticNoResultCount += 1;
          this.dirtyDelta = true;
        } else {
          // Reset when we get non-empty results.
          this.semanticNoResultCount = 0;
        }
      }
    } catch (e) {
      // Context should never break orchestration.
      this.logger.logError(e as Error, 'AdvancedContextEngine: recordToolExecution failed');
    }
  }

  public markErrorFile(filePath: string) {
    const abs = path.isAbsolute(filePath) ? filePath : path.resolve(this.cwd, filePath);
    this.pushRecent(this.recentErrors, abs, 10);
    this.dirtyDelta = true;
  }

  public isWorkspaceEffectivelyEmpty(): boolean {
    try {
      const files = fs.readdirSync(this.cwd);
      return files.length === 0 || (files.length === 1 && files[0] === '.forq');
    } catch {
      return false;
    }
  }

  /**
   * Build initial context block for a goal (semantic + editor/pinned/recents).
   */
  public async buildInitialContext(goal: string, options: AdvancedContextOptions = {}): Promise<string> {
    if (!this.cwd) return '';

    if (this.isWorkspaceEffectivelyEmpty()) {
      // Explicitly skip semantic/context building for empty directories.
      return '';
    }

    const includeSemantic = options.includeSemantic !== false;
    if (includeSemantic) {
      await this.ensureSemantic(goal);
    }

    return this.renderFullContext(goal);
  }

  /**
   * Build a small delta context update when new info exists (edits/errors/semantic loop guidance).
   * Returns empty string if no meaningful update.
   */
  public async buildDeltaContextUpdate(): Promise<string> {
    if (!this.dirtyDelta) return '';
    this.dirtyDelta = false;

    const blocks: string[] = [];

    const guidance = this.getAntiLoopGuidance();
    if (guidance) {
      blocks.push(`## Context Update: Guidance\n${guidance}`);
    }

    const recentEditsBlock = this.renderFileListPreview('Recently edited files', this.recentEdits, 3, 1200);
    if (recentEditsBlock) blocks.push(recentEditsBlock);

    const recentErrorsBlock = this.renderFileListPreview('Recently error-related files', this.recentErrors, 3, 1200);
    if (recentErrorsBlock) blocks.push(recentErrorsBlock);

    const openEditorsBlock = this.renderFileListPreview(
      'Currently open editor files',
      this.openEditors.map((e) => e.filePath),
      2,
      1000,
    );
    if (openEditorsBlock) blocks.push(openEditorsBlock);

    if (blocks.length === 0) return '';
    return `\n---\n[Context Update]\n${blocks.join('\n\n')}\n`;
  }

  private async ensureSemantic(goal: string) {
    const query = goal.trim();
    if (!query) return;

    const cacheKey = query;
    const cached = this.semanticCache.get(cacheKey);
    // TTL: 5 minutes
    if (cached && Date.now() - cached.createdAt < 5 * 60 * 1000) {
      return;
    }

    try {
      const results = await performSemanticSearch(
        query,
        this.cwd,
        this.cwd,
        this.semanticTopK,
        this.logger,
      );
      const entry: SemanticCacheEntry = {
        query,
        createdAt: Date.now(),
        results,
        empty: !results || results.length === 0,
      };
      this.semanticCache.set(cacheKey, entry);
      this.lastSemanticQuery = query;
      if (entry.empty) {
        this.semanticNoResultCount += 1;
      } else {
        this.semanticNoResultCount = 0;
      }
      this.dirtyDelta = true;
    } catch (e) {
      this.logger.logError(e as Error, 'AdvancedContextEngine: semantic search failed');
    }
  }

  private renderFullContext(goal: string): string {
    const blocks: string[] = [];

    const guidance = this.getAntiLoopGuidance();
    if (guidance) blocks.push(`## Guidance\n${guidance}`);

    const semanticBlock = this.renderSemantic(goal);
    if (semanticBlock) blocks.push(semanticBlock);

    const pinned = this.renderFileListPreview('Pinned files', Array.from(this.pinnedFiles), 3, 1500);
    if (pinned) blocks.push(pinned);

    const openEditors = this.renderFileListPreview(
      'Open editor files',
      this.openEditors.map((e) => e.filePath),
      2,
      1200,
    );
    if (openEditors) blocks.push(openEditors);

    const recents = this.renderFileListPreview('Recently edited files', this.recentEdits, 3, 1200);
    if (recents) blocks.push(recents);

    const errors = this.renderFileListPreview('Recently error-related files', this.recentErrors, 3, 1200);
    if (errors) blocks.push(errors);

    if (blocks.length === 0) return '';
    return `[Context]\n${blocks.join('\n\n')}\n`;
  }

  private renderSemantic(goal: string): string {
    const entry = this.semanticCache.get(goal.trim());
    if (!entry) return '';
    if (entry.empty) {
      return `## Semantic search\nNo relevant snippets found for: ${entry.query}`;
    }

    let s = `## Semantic search (top ${Math.min(this.semanticTopK, entry.results.length)})\n`;
    for (const r of entry.results) {
      s += `--- File: ${r.filePath} (Similarity: ${(r.similarity * 100).toFixed(1)}%) ---\n`;
      s += `\`\`\`\n${this.trimToChars(r.snippet, 1200)}\n\`\`\`\n\n`;
    }
    return s.trimEnd();
  }

  private getAntiLoopGuidance(): string {
    if (this.semanticNoResultCount >= 2) {
      const q = this.lastSemanticQuery ? ` Last semantic query: "${this.lastSemanticQuery}".` : '';
      return `Semantic search has returned no relevant results multiple times.${q}\nDO NOT keep calling semanticSearch. Proceed using concrete tools (e.g., bootstrapProject, createFile/editFile, execute_command) to make progress.`;
    }
    return '';
  }

  private renderFileListPreview(
    title: string,
    absPaths: string[],
    maxFiles: number,
    maxCharsPerFile: number,
  ): string {
    const files = (absPaths || []).filter(Boolean).slice(0, maxFiles);
    if (files.length === 0) return '';

    const maxCharsTotal = this.maxContextTokens * AdvancedContextEngine.CHARS_PER_TOKEN;
    let currentChars = 0;
    let out = `## ${title}\n`;

    for (const abs of files) {
      const rel = path.relative(this.cwd, abs);
      const header = `--- FILE: ${rel} ---\n`;
      const footer = `\n--- END FILE: ${rel} ---\n\n`;
      let content = '';
      try {
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          content = fs.readFileSync(abs, 'utf8');
        } else {
          content = '[Missing file or not a file]';
        }
      } catch {
        content = '[Failed to read file]';
      }

      content = this.trimToChars(content, maxCharsPerFile);
      const block = header + content + footer;

      if (currentChars + block.length > maxCharsTotal) {
        break;
      }
      out += block;
      currentChars += block.length;
    }

    return out.trimEnd();
  }

  private pushRecent(arr: string[], absPath: string, max: number) {
    const idx = arr.indexOf(absPath);
    if (idx !== -1) arr.splice(idx, 1);
    arr.unshift(absPath);
    if (arr.length > max) arr.length = max;
  }

  private trimToChars(s: string, maxChars: number): string {
    if (!s) return '';
    if (s.length <= maxChars) return s;
    return s.slice(0, Math.max(0, maxChars - 40)) + '\n...[TRUNCATED]';
  }
}

