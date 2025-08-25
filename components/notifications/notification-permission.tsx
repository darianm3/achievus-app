'use client';

import { useState, useEffect } from 'react';
import { Bell, BellOff, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  initializeOneSignal, 
  requestNotificationPermission, 
  getNotificationPermissionStatus,
  setUserTags 
} from '@/lib/onesignal';

interface NotificationPermissionProps {
  userId: string;
  onPermissionGranted?: () => void;
}

export function NotificationPermission({ userId, onPermissionGranted }: NotificationPermissionProps) {
  const [permission, setPermission] = useState<'default' | 'granted' | 'denied'>('default');
  const [isLoading, setIsLoading] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isConfigured, setIsConfigured] = useState(true);

  useEffect(() => {
    const init = async () => {
      if (typeof window === 'undefined') return;
      
      // Check if OneSignal is configured
      const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
      if (!appId || appId === 'your_onesignal_app_id_here') {
        setIsConfigured(false);
        return;
      }
      
      // Initialize OneSignal
      await initializeOneSignal();
      setIsInitialized(true);
      
      // Check current permission status
      const status = await getNotificationPermissionStatus();
      setPermission(status as 'default' | 'granted' | 'denied');
      
      // Show banner if not yet granted
      if (status === 'default') {
        setShowBanner(true);
      }
      
      // Set user tags for targeting
      if (status === 'granted' && userId) {
        await setUserTags({ userId });
        
        // Save player ID to database
        if (window.OneSignal) {
          try {
            let playerId = null;
            
            // Try new API first
            if (window.OneSignal.User && window.OneSignal.User.PushSubscription) {
              const subscription = await (window.OneSignal.User.PushSubscription as any).get?.();
              playerId = subscription?.id;
            } else if ((window.OneSignal as any).getUserId) {
              // Fall back to older API
              playerId = await (window.OneSignal as any).getUserId();
            }
            
            if (playerId) {
              await fetch('/api/notifications', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'save_player_id',
                  playerId
                })
              });
            }
          } catch (e) {
            console.log('Could not get player ID');
          }
        }
      }
    };

    init();
  }, [userId]);

  const handleEnableNotifications = async () => {
    setIsLoading(true);
    try {
      const granted = await requestNotificationPermission();
      
      if (granted) {
        setPermission('granted');
        setShowBanner(false);
        
        // Set user tags
        await setUserTags({ userId });
        
        // Save player ID to database
        if (window.OneSignal) {
          try {
            let playerId = null;
            
            // Try new API first
            if (window.OneSignal.User && window.OneSignal.User.PushSubscription) {
              const subscription = await (window.OneSignal.User.PushSubscription as any).get?.();
              playerId = subscription?.id;
            } else if ((window.OneSignal as any).getUserId) {
              // Fall back to older API
              playerId = await (window.OneSignal as any).getUserId();
            }
            
            if (playerId) {
              await fetch('/api/notifications', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'save_player_id',
                  playerId
                })
              });
            }
          } catch (e) {
            console.log('Could not get player ID');
          }
        }
        
        // Schedule daily notifications
        await fetch('/api/notifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'schedule_daily'
          })
        });
        
        onPermissionGranted?.();
      } else {
        setPermission('denied');
      }
    } catch (error) {
      console.error('Error requesting permission:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Don't show anything if OneSignal isn't configured
  if (!isConfigured) {
    return null;
  }

  if (!isInitialized || permission === 'granted' || !showBanner) {
    return null;
  }

  if (permission === 'denied') {
    return (
      <Alert className="mb-4">
        <BellOff className="h-4 w-4" />
        <AlertDescription>
          Notifications are blocked. To receive reminders, please enable notifications in your browser settings.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Card className="mb-6 border-blue-200 bg-blue-50/50">
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div className="flex gap-3 flex-1">
            <Bell className="w-5 h-5 text-blue-600 mt-0.5" />
            <div className="space-y-2 flex-1">
              <p className="text-sm font-medium text-gray-900">
                Enable notifications to never miss your planning sessions
              </p>
              <p className="text-sm text-gray-600">
                We'll remind you about your evening planning and check-ins at your preferred times.
              </p>
              <Button
                onClick={handleEnableNotifications}
                disabled={isLoading}
                size="sm"
                className="mt-2"
              >
                {isLoading ? 'Enabling...' : 'Enable Notifications'}
              </Button>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => setShowBanner(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// OneSignal types are already declared elsewhere