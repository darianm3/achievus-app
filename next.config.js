/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disable x-powered-by header
  poweredByHeader: false,
  
  // Fix for React 19 hydration issues
  reactStrictMode: false,
  
  // Enable PWA features
  headers: async () => {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
        ],
      },
      {
        // Serve OneSignal service workers with proper headers
        source: '/OneSignalSDKWorker.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          {
            key: 'Content-Type',
            value: 'application/javascript; charset=utf-8',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      {
        source: '/OneSignalSDK.sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          {
            key: 'Content-Type',
            value: 'application/javascript; charset=utf-8',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      {
        source: '/manifest.json',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/manifest+json; charset=utf-8',
          },
        ],
      },
    ];
  },
  
  // Prevent Next.js from redirecting service worker files
  async rewrites() {
    return {
      beforeFiles: [
        // Ensure service worker files are served from public directory
        {
          source: '/OneSignalSDKWorker.js',
          destination: '/OneSignalSDKWorker.js',
        },
        {
          source: '/OneSignalSDK.sw.js',
          destination: '/OneSignalSDK.sw.js',
        },
      ],
    };
  },
};

module.exports = nextConfig;