'use client';

import React, { Component, ReactNode } from 'react';
import { AlertCircle, RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorType: 'network' | 'api' | 'general' | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorType: null };
  }

  static getDerivedStateFromError(error: Error): State {
    let errorType: State['errorType'] = 'general';
    
    const errorMessage = error.message?.toLowerCase() || '';
    
    if (errorMessage.includes('fetch') || 
        errorMessage.includes('network') || 
        errorMessage.includes('failed to fetch')) {
      errorType = 'network';
    } else if (errorMessage.includes('openai') || 
               errorMessage.includes('pinecone') || 
               errorMessage.includes('supabase') ||
               errorMessage.includes('api')) {
      errorType = 'api';
    }
    
    return { 
      hasError: true, 
      error,
      errorType
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Error Boundary caught:', error, errorInfo);
    this.props.onError?.(error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorType: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return <>{this.props.fallback}</>;
      }

      const { error, errorType } = this.state;
      
      return (
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="max-w-md w-full space-y-4">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>
                {errorType === 'network' && 'Network Error'}
                {errorType === 'api' && 'Service Unavailable'}
                {errorType === 'general' && 'Something went wrong'}
              </AlertTitle>
              <AlertDescription className="mt-2">
                {errorType === 'network' && (
                  <div className="space-y-2">
                    <p>Unable to connect to the server. Please check your internet connection.</p>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <WifiOff className="h-4 w-4" />
                      <span>You may be offline</span>
                    </div>
                  </div>
                )}
                {errorType === 'api' && (
                  <p>One of our services is temporarily unavailable. Please try again in a few moments.</p>
                )}
                {errorType === 'general' && (
                  <p>An unexpected error occurred. We've been notified and are working on a fix.</p>
                )}
                {process.env.NODE_ENV === 'development' && error && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm">Error details</summary>
                    <pre className="mt-2 text-xs overflow-auto p-2 bg-black/10 rounded">
                      {error.message}
                    </pre>
                  </details>
                )}
              </AlertDescription>
            </Alert>

            <Button 
              onClick={this.handleReset}
              className="w-full"
              variant="outline"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Try Again
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}