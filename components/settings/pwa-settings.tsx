'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useInstallPrompt } from '@/components/pwa/pwa-installer';
import { Download, CheckCircle2, AlertCircle, Smartphone } from 'lucide-react';

export function PWASettings() {
  const { canInstall, install } = useInstallPrompt();
  const [isInstalled, setIsInstalled] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [swStatus, setSwStatus] = useState<'checking' | 'registered' | 'not-supported' | 'error'>('checking');

  useEffect(() => {
    // Check if app is installed
    setIsStandalone(window.matchMedia('(display-mode: standalone)').matches);
    
    // Check iOS specific install
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isIOSInstalled = (window.navigator as any).standalone === true;
    setIsInstalled(isStandalone || isIOSInstalled);

    // Check service worker status
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (reg) {
          setSwStatus('registered');
        } else {
          setSwStatus('error');
        }
      }).catch(() => {
        setSwStatus('error');
      });
    } else {
      setSwStatus('not-supported');
    }
  }, [isStandalone]);

  const handleInstall = async () => {
    const success = await install();
    if (success) {
      setIsInstalled(true);
    }
  };

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone className="h-5 w-5" />
          App Installation
        </CardTitle>
        <CardDescription>
          Install Wenze as an app for quick access and offline capabilities
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Installation Status */}
        <div className="rounded-lg border p-4">
          <div className="flex items-start gap-3">
            {isInstalled ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-green-500 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium">App Installed</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Wenze is installed and ready to use offline
                  </p>
                </div>
              </>
            ) : (
              <>
                <AlertCircle className="h-5 w-5 text-yellow-500 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium">App Not Installed</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Install the app for a better experience with offline access
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Service Worker Status */}
        <div className="rounded-lg border p-4">
          <div className="flex items-start gap-3">
            {swStatus === 'registered' ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-green-500 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium">Offline Mode Ready</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    The app can work offline and will sync when reconnected
                  </p>
                </div>
              </>
            ) : swStatus === 'not-supported' ? (
              <>
                <AlertCircle className="h-5 w-5 text-red-500 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium">Offline Mode Not Supported</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Your browser doesn't support offline functionality
                  </p>
                </div>
              </>
            ) : (
              <>
                <AlertCircle className="h-5 w-5 text-yellow-500 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium">Offline Mode Initializing</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Setting up offline capabilities...
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Installation Button or Instructions */}
        {!isInstalled && (
          <div className="space-y-3">
            {canInstall ? (
              <Button onClick={handleInstall} className="w-full">
                <Download className="h-4 w-4 mr-2" />
                Install App
              </Button>
            ) : isIOS ? (
              <div className="rounded-lg bg-muted p-4">
                <p className="font-medium mb-2">Install on iOS:</p>
                <ol className="text-sm space-y-1 text-muted-foreground">
                  <li>1. Tap the Share button in Safari</li>
                  <li>2. Scroll down and tap "Add to Home Screen"</li>
                  <li>3. Tap "Add" to install</li>
                </ol>
              </div>
            ) : (
              <div className="rounded-lg bg-muted p-4">
                <p className="text-sm text-muted-foreground">
                  Installation will be available when you visit the site in a supported browser
                </p>
              </div>
            )}
          </div>
        )}

        {/* PWA Features */}
        <div className="rounded-lg bg-muted p-4">
          <p className="font-medium mb-2">App Features:</p>
          <ul className="text-sm space-y-1 text-muted-foreground">
            <li>• Quick access from home screen</li>
            <li>• Works offline with cached data</li>
            <li>• Push notifications for reminders</li>
            <li>• Full-screen experience</li>
            <li>• Automatic updates</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}