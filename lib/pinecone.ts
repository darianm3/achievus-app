import { Pinecone } from '@pinecone-database/pinecone';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

let pineconeClient: Pinecone | null = null;

export function getPineconeClient(): Pinecone {
  if (!pineconeClient) {
    if (!process.env.PINECONE_API_KEY) {
      throw new Error('PINECONE_API_KEY is not set');
    }
    
    pineconeClient = new Pinecone({
      apiKey: process.env.PINECONE_API_KEY,
    });
  }
  
  return pineconeClient;
}

export async function getIndex() {
  const client = getPineconeClient();
  const indexName = process.env.PINECONE_INDEX_NAME || 'wenze-memory';
  
  console.log(`🔗 Connecting to Pinecone index: ${indexName}`);
  
  const indexList = await client.listIndexes();
  const indexExists = indexList.indexes?.some(index => index.name === indexName);
  
  if (!indexExists) {
    console.log(`📝 Index ${indexName} not found, creating...`);
    await client.createIndex({
      name: indexName,
      dimension: 1536,
      metric: 'cosine',
      spec: {
        serverless: {
          cloud: 'aws',
          region: 'us-east-1'
        }
      }
    });
    
    await new Promise(resolve => setTimeout(resolve, 60000));
  } else {
    console.log(`✅ Connected to existing index: ${indexName}`);
  }
  
  return client.index(indexName);
}

export async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const response = await openai.embeddings.create({
      model: 'text-embedding-ada-002',
      input: text,
    });
    
    return response.data[0].embedding;
  } catch (error) {
    console.error('Error generating embedding:', error);
    throw new Error('Failed to generate embedding');
  }
}

export interface MemoryMetadata {
  userId: string;
  type: 'planning' | 'checkin' | 'chat' | 'excuse' | 'pattern' | 'breakthrough' | 'milestone-review';
  timestamp: string;
  category?: string;
  goalId?: string;
  milestoneId?: string;
  completed?: boolean;
  excuse?: string;
  pattern?: string;
  emotionalTone?: string;
  healthStatus?: 'on-track' | 'at-risk' | 'off-track';
  reflectionPrompts?: string[];
  content: string;
}

export async function storeMemory(
  userId: string,
  content: string,
  metadata: Partial<MemoryMetadata>
): Promise<void> {
  try {
    console.log(`📝 Preparing to store memory for user: ${userId}`);
    console.log(`📄 Content length: ${content.length} characters`);
    console.log(`🏷️ Metadata type: ${metadata.type}`);
    
    const index = await getIndex();
    const embedding = await generateEmbedding(content);
    
    const id = `${userId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    console.log(`🔑 Generated memory ID: ${id}`);
    
    await index.upsert([
      {
        id,
        values: embedding,
        metadata: {
          userId,
          content: content.substring(0, 1000),
          timestamp: new Date().toISOString(),
          ...metadata,
        } as any,
      },
    ]);
    
    console.log(`✅ Successfully stored memory in Pinecone - ID: ${id}`);
  } catch (error) {
    console.error('❌ Error storing memory:', error);
    console.error('Stack trace:', (error as Error).stack);
    throw new Error('Failed to store memory');
  }
}

export async function recallMemories(
  userId: string,
  query: string,
  topK: number = 5,
  filter?: Record<string, any>
): Promise<any[]> {
  try {
    const index = await getIndex();
    const queryEmbedding = await generateEmbedding(query);
    
    const queryOptions: any = {
      vector: queryEmbedding,
      topK,
      includeMetadata: true,
      filter: {
        userId: { $eq: userId },
        ...filter,
      },
    };
    
    const results = await index.query(queryOptions);
    
    console.log(`🔍 Found ${results.matches?.length || 0} memories for user ${userId}`);
    
    return results.matches || [];
  } catch (error) {
    console.error('Error recalling memories:', error);
    return [];
  }
}

export async function findSimilarPatterns(
  userId: string,
  currentContext: string,
  options?: {
    type?: string;
    types?: string[];
    milestoneId?: string;
    limit?: number;
  }
): Promise<any[]> {
  let filter: Record<string, any> = {};
  
  if (options?.type) {
    filter.type = { $eq: options.type };
  } else if (options?.types && options.types.length > 0) {
    filter.type = { $in: options.types };
  }
  
  if (options?.milestoneId) {
    filter.milestoneId = { $eq: options.milestoneId };
  }
  
  const limit = options?.limit || 10;
  
  return recallMemories(userId, currentContext, limit, filter);
}

export async function getRecentMemories(
  userId: string,
  days: number = 7,
  type?: string
): Promise<any[]> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);
  
  const filter: Record<string, any> = {
    timestamp: { $gte: cutoffDate.toISOString() }
  };
  
  if (type) {
    filter.type = { $eq: type };
  }
  
  return recallMemories(userId, 'recent activities and conversations', 20, filter);
}

export async function deleteUserMemories(userId: string): Promise<void> {
  try {
    const index = await getIndex();
    
    await index.deleteMany({
      filter: {
        userId: { $eq: userId }
      }
    });
  } catch (error) {
    console.error('Error deleting user memories:', error);
    throw new Error('Failed to delete user memories');
  }
}

export function formatMemoryContext(memories: any[]): string {
  if (!memories || memories.length === 0) {
    return '';
  }
  
  const formattedMemories = memories
    .map((memory, index) => {
      const meta = memory.metadata || {};
      const date = meta.timestamp ? new Date(meta.timestamp).toLocaleDateString() : 'Unknown date';
      const type = meta.type || 'conversation';
      const content = meta.content || '';
      
      return `[${date} - ${type}]: ${content}`;
    })
    .join('\n\n');
  
  return `\n\n--- Relevant Past Context ---\n${formattedMemories}\n--- End Context ---\n\n`;
}