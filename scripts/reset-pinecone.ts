import { Pinecone } from '@pinecone-database/pinecone';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

async function resetPineconeIndex() {
  console.log('🔄 Starting Pinecone index reset...');
  
  if (!process.env.PINECONE_API_KEY) {
    console.error('❌ PINECONE_API_KEY is not set in .env.local');
    process.exit(1);
  }

  const client = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY,
  });

  const indexName = process.env.PINECONE_INDEX_NAME || 'wenze-memory';

  try {
    // Check if index exists
    const indexList = await client.listIndexes();
    const indexExists = indexList.indexes?.some(index => index.name === indexName);

    if (indexExists) {
      console.log(`📝 Found existing index: ${indexName}`);
      console.log('🗑️  Deleting old index...');
      await client.deleteIndex(indexName);
      console.log('✅ Old index deleted successfully');
      
      // Wait a bit for deletion to complete
      console.log('⏳ Waiting for deletion to complete...');
      await new Promise(resolve => setTimeout(resolve, 10000));
    }

    // Create new index with correct dimensions
    console.log('🏗️  Creating new index with dimension 1536...');
    await client.createIndex({
      name: indexName,
      dimension: 1536, // OpenAI ada-002 embedding dimension
      metric: 'cosine',
      spec: {
        serverless: {
          cloud: 'aws',
          region: 'us-east-1'
        }
      }
    });

    console.log('⏳ Waiting for index to be ready (this may take up to 60 seconds)...');
    
    // Wait for index to be ready
    let isReady = false;
    let attempts = 0;
    const maxAttempts = 60;
    
    while (!isReady && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      try {
        const indexList = await client.listIndexes();
        const index = indexList.indexes?.find(i => i.name === indexName);
        
        if (index && index.status?.ready) {
          isReady = true;
        }
        
        attempts++;
        process.stdout.write('.');
      } catch (error) {
        // Index might not be ready yet
        attempts++;
      }
    }
    
    console.log(''); // New line after dots
    
    if (isReady) {
      console.log('✅ New Pinecone index created successfully with dimension 1536!');
      console.log(`📊 Index name: ${indexName}`);
      console.log('🎉 You can now use the memory features in your app');
    } else {
      console.log('⚠️  Index creation is taking longer than expected.');
      console.log('Please check your Pinecone dashboard to verify the index status.');
    }
    
  } catch (error) {
    console.error('❌ Error resetting Pinecone index:', error);
    process.exit(1);
  }

  process.exit(0);
}

// Run the reset
resetPineconeIndex();