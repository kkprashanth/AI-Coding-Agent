/**
 * Semantic Search Tool
 * Returns semantically relevant code snippets based on a natural language query
 */

import * as fs from 'fs';
import * as path from 'path';
import { Tool, ToolContext, ToolParameters } from '../types/tools';
import computeCosineSimilarity from 'compute-cosine-similarity';
import { createEmbedding } from './semantic-embed';
import * as glob from 'glob';
import { exec } from 'child_process';
import { promisify } from 'util';

// Convert exec to promise-based
const execAsync = promisify(exec);

/**
 * Type definition for code snippets with embeddings
 */
interface CodeSnippet {
  id: string;
  filePath: string;
  code: string;
  vector: number[];
}

/**
 * Type definition for semantic search results
 */
interface SearchResult {
  filePath: string;
  snippet: string;
  similarity: number;
}

import * as crypto from 'crypto';

/**
 * Returns the directory where embeddings are stored
 */
function getEmbeddingDir(codebase: string): string {
  // Create a safe directory name from the codebase path to handle absolute paths correctly
  const safeDirName = crypto.createHash('md5').update(codebase).digest('hex');
  return path.join(process.cwd(), '.forq', 'embeddings', safeDirName);
}

/**
 * Creates directory for embeddings if it doesn't exist
 */
function ensureEmbeddingDir(codebase: string): string {
  const dir = getEmbeddingDir(codebase);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * Extracts code snippets from a codebase by scanning files
 * In a more advanced implementation, this would parse the AST to extract logical units
 */
async function extractCodeSnippets(
  codebase: string,
  contextCwd: string,
  logger: any,
): Promise<{ filePath: string; content: string }[]> {
  const safeCodebase = codebase === '/' ? '.' : codebase;
  const codebasePath = path.resolve(contextCwd, safeCodebase);
  logger.logAction('Scanning Codebase', { path: codebasePath });

  try {
    // Get list of code files using a cross-platform glob instead of Unix 'find'
    const pattern = '**/*.{js,ts,jsx,tsx,py,java,c,cpp,rb,go,rs,php,html,css,scss,md,json}';
    const ignore = ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/build/**'];

    // Glob returns absolute or relative depending on options. We use absolute here.
    const files = glob.sync(pattern, {
      cwd: codebasePath,
      ignore: ignore,
      absolute: true,
      nodir: true
    });

    const snippets: { filePath: string; content: string }[] = [];

    // For simplicity, treat each file as a single snippet in this implementation
    for (const filePath of files) {
      try {
        const content = fs.readFileSync(filePath, 'utf8');
        snippets.push({ filePath, content });
      } catch (error) {
        logger.logError(error as Error, `Failed to read file: ${filePath}`);
      }
    }

    return snippets;
  } catch (error) {
    logger.logError(error as Error, `Failed to scan codebase: ${codebasePath}`);
    return [];
  }
}

/**
 * Generates embeddings for code snippets if they don't already exist
 */
export async function ensureCodebaseEmbeddings(codebase: string, contextCwd: string, logger: any): Promise<CodeSnippet[]> {
  // Use codebase string itself for finding the safe directory so caching applies per folder path
  const embeddingPathStr = path.resolve(contextCwd, codebase === '/' ? '.' : codebase);
  const embeddingDir = ensureEmbeddingDir(embeddingPathStr);
  const embeddingsFile = path.join(embeddingDir, 'embeddings.json');

  // Check if embeddings already exist
  if (fs.existsSync(embeddingsFile)) {
    try {
      const data = fs.readFileSync(embeddingsFile, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      logger.logError(error as Error, `Failed to read existing embeddings: ${embeddingsFile}`);
      // If reading fails, regenerate embeddings
    }
  }

  // Create new embeddings
  logger.logAction('Generating Codebase Embeddings', { codebase: embeddingPathStr });
  const snippets = await extractCodeSnippets(codebase, contextCwd, logger);

  const codeSnippets: CodeSnippet[] = [];
  for (const { filePath, content } of snippets) {
    try {
      const id = path.relative(contextCwd, filePath);
      // Skip if content is too large
      if (content.length > 8000) {
        // For large files, we'd ideally split them into logical chunks
        // For simplicity in this implementation, we'll just take the first 8000 chars
        const truncatedContent = content.substring(0, 8000);
        const vector = await createEmbedding(truncatedContent);
        codeSnippets.push({
          id,
          filePath,
          code: truncatedContent,
          vector,
        });
      } else {
        const vector = await createEmbedding(content);
        codeSnippets.push({
          id,
          filePath,
          code: content,
          vector,
        });
      }
    } catch (error) {
      logger.logError(error as Error, `Failed to embed snippet: ${filePath}`);
    }
  }

  // Save embeddings
  try {
    fs.writeFileSync(embeddingsFile, JSON.stringify(codeSnippets, null, 2));
  } catch (error) {
    logger.logError(error as Error, `Failed to save embeddings: ${embeddingsFile}`);
  }

  return codeSnippets;
}

/**
 * Performs semantic search on code snippets
 */
export async function performSemanticSearch(
  query: string,
  codebase: string,
  contextCwd: string,
  topK: number,
  logger: any,
): Promise<SearchResult[]> {
  // Ensure embeddings exist for the codebase
  const snippets = await ensureCodebaseEmbeddings(codebase, contextCwd, logger);

  if (snippets.length === 0) {
    logger.logAction('Semantic Search', { status: 'No snippets found', codebase });
    return [];
  }

  // Create embedding for the query
  const queryVector = await createEmbedding(query);

  // Calculate similarity scores
  const similarities = snippets.map((snippet) => ({
    snippetObj: snippet,
    filePath: snippet.filePath,
    similarity: computeCosineSimilarity(queryVector, snippet.vector) || 0,
  }));

  // Sort by similarity (descending)
  similarities.sort((a, b) => b.similarity - a.similarity);

  // Return top K results
  return similarities.slice(0, topK).map((result) => ({
    filePath: result.filePath,
    snippet: result.snippetObj.code,
    similarity: result.similarity,
  }));
}

/**
 * The semanticSearch tool
 */
export const tool: Tool = {
  name: 'semanticSearch',
  description:
    'Returns semantically relevant code snippets based on a natural language query. This tool uses embeddings to find code that matches the meaning of your query.',
  parameterSchema: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'The natural language query to find semantically relevant code snippets.',
      },
      codebase: {
        type: 'string',
        description: 'The path of the codebase within which to perform the semantic search.',
      },
      topK: {
        type: 'number',
        description: 'The number of top results to return. Default is 5.',
      },
    },
    required: ['query', 'codebase'],
  },
  requiresPermission: false,
  execute: async (parameters: ToolParameters, context: ToolContext): Promise<any> => {
    let { query, codebase, topK = 5 } = parameters;
    if (codebase === '/') codebase = '.';

    context.logger.logAction('Semantic Search', { query, codebase });

    try {
      const results = await performSemanticSearch(query, codebase, context.cwd, topK, context.logger);

      if (results.length === 0) {
        return "No results found. The directory may be empty. STOP searching and proceed with your task (e.g., use bootstrapProject, write_file, or run commands). Do NOT try another search query.";
      }

      return {
        query,
        codebase,
        results,
      };
    } catch (error) {
      context.logger.logError(error as Error, 'Failed to perform semantic search');
      throw error;
    }
  },
};
