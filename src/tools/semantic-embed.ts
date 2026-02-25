/**
 * Tool for creating semantic embeddings from text using OpenAI
 */

import { Tool, ToolContext, ToolParameters } from '../types/tools';
import OpenAI from 'openai';
import { getOllamaConfig } from '../api/ai';

function getAI(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is not configured in .env file.');
  }
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

/**
 * Converts text into embedding vectors using OpenAI's embedding API
 *
 * @param text The text to embed
 * @returns A promise resolving to an array of floating point values (embedding vector)
 */
export async function createEmbedding(text: string): Promise<number[]> {
  try {
    const config = getOllamaConfig();
    const model = config.embeddingModel || 'text-embedding-3-small'; // default fallback

    const response = await getAI().embeddings.create({
      model: model,
      input: text,
    });

    if (response.data && response.data.length > 0) {
      return response.data[0].embedding;
    }
    throw new Error('No embeddings returned from OpenAI API');
  } catch (error) {
    console.error('Error creating embedding:', error);
    throw new Error(
      `Failed to create embedding via OpenAI: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * The semanticEmbed tool implementation
 */
export const tool: Tool = {
  name: 'semanticEmbed',
  description:
    'Converts input text into a semantic embedding vector. This is used for semantic analysis and comparison of code or text.',
  parameterSchema: {
    type: 'object',
    properties: {
      text: {
        type: 'string',
        description: 'The text to be converted into an embedding vector for semantic analysis.',
      },
    },
    required: ['text'],
  },
  requiresPermission: false,
  execute: async (parameters: ToolParameters, context: ToolContext): Promise<any> => {
    const { text } = parameters;

    context.logger.logAction('Semantic Embed', {
      text: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
    });

    try {
      const embedding = await createEmbedding(text);

      return {
        text: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
        vector: embedding,
        dimensions: embedding.length,
      };
    } catch (error) {
      context.logger.logError(error as Error, 'Failed to create embedding');
      throw error;
    }
  },
};
