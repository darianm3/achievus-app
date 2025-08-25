import { useState, useCallback, useEffect, useRef } from 'react';

type AsyncState<T> = {
  data: T | null;
  error: Error | null;
  loading: boolean;
};

type UseAsyncOptions = {
  onSuccess?: (data: any) => void;
  onError?: (error: Error) => void;
  immediate?: boolean;
};

export function useAsync<T = any>(
  asyncFunction: () => Promise<T>,
  options: UseAsyncOptions = {}
) {
  const [state, setState] = useState<AsyncState<T>>({
    data: null,
    error: null,
    loading: false,
  });

  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const execute = useCallback(async () => {
    setState({ data: null, error: null, loading: true });
    
    try {
      const result = await asyncFunction();
      
      if (isMountedRef.current) {
        setState({ data: result, error: null, loading: false });
        options.onSuccess?.(result);
      }
      
      return result;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      
      if (isMountedRef.current) {
        setState({ data: null, error: err, loading: false });
        options.onError?.(err);
      }
      
      throw err;
    }
  }, [asyncFunction, options.onSuccess, options.onError]);

  useEffect(() => {
    if (options.immediate) {
      execute();
    }
  }, []);

  return {
    ...state,
    execute,
    reset: () => setState({ data: null, error: null, loading: false }),
  };
}

export function useAsyncFetch<T = any>(
  url: string,
  options?: RequestInit,
  deps: any[] = []
) {
  const fetchData = useCallback(async () => {
    const response = await fetch(url, options);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return response.json() as Promise<T>;
  }, [url, ...deps]);

  return useAsync(fetchData, { immediate: true });
}