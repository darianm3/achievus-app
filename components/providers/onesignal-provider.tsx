'use client';

import { useEffect } from 'react';
import { initializeOneSignal } from '@/lib/onesignal';

export function OneSignalProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Initialize OneSignal when the app loads
    const init = async () => {
      try {
        await initializeOneSignal();
      } catch (error) {
        console.error('Failed to initialize OneSignal:', error);
      }
    };

    // Only initialize in browser environment
    if (typeof window !== 'undefined') {
      init();
    }
  }, []);

  return <>{children}</>;
}