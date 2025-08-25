import { NextResponse } from 'next/server';

export type ServiceError = {
  service: 'openai' | 'pinecone' | 'supabase' | 'unknown';
  message: string;
  originalError?: unknown;
};

export function detectServiceError(error: unknown): ServiceError {
  const errorMessage = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  
  if (errorMessage.includes('openai') || errorMessage.includes('gpt') || errorMessage.includes('completion')) {
    return {
      service: 'openai',
      message: 'OpenAI service is temporarily unavailable',
      originalError: error
    };
  }
  
  if (errorMessage.includes('pinecone') || errorMessage.includes('vector') || errorMessage.includes('embedding')) {
    return {
      service: 'pinecone',
      message: 'Memory service is temporarily unavailable',
      originalError: error
    };
  }
  
  if (errorMessage.includes('supabase') || errorMessage.includes('database') || errorMessage.includes('postgres')) {
    return {
      service: 'supabase',
      message: 'Database service is temporarily unavailable',
      originalError: error
    };
  }
  
  return {
    service: 'unknown',
    message: 'An unexpected error occurred',
    originalError: error
  };
}

export function handleApiError(error: unknown) {
  console.error('API Error:', error);
  
  const serviceError = detectServiceError(error);
  
  const statusCode = serviceError.service === 'unknown' ? 500 : 503;
  
  return NextResponse.json(
    {
      error: serviceError.message,
      service: serviceError.service,
      timestamp: new Date().toISOString(),
      ...(process.env.NODE_ENV === 'development' && {
        details: error instanceof Error ? error.message : String(error)
      })
    },
    { status: statusCode }
  );
}

export function withErrorHandler<T extends (...args: any[]) => Promise<NextResponse>>(
  handler: T
): T {
  return (async (...args: Parameters<T>) => {
    try {
      return await handler(...args);
    } catch (error) {
      return handleApiError(error);
    }
  }) as T;
}