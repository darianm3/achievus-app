'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';

const ServiceWorkerProvider = dynamic(
  () => import('./service-worker-provider').then(mod => ({ default: mod.ServiceWorkerProvider })),
  { 
    ssr: false,
    loading: () => null
  }
);

export function ServiceWorkerWrapper() {
  return (
    <Suspense fallback={null}>
      <ServiceWorkerProvider />
    </Suspense>
  );
}