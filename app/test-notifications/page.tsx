'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Bell, Send, Check, X } from 'lucide-react';
import { requestNotificationPermission, getNotificationPermissionStatus } from '@/lib/onesignal';

export default function TestNotificationsPage() {
  const [permission, setPermission] = useState<string>('checking...');
  const [testResult, setTestResult] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);

  const checkPermission = async () => {
    const status = await getNotificationPermissionStatus();
    console.log('Current notification permission:', status);
    setPermission(status);
  };

  const requestPermission = async () => {
    setIsLoading(true);
    try {
      const granted = await requestNotificationPermission();
      if (granted) {
        setPermission('granted');
        setTestResult('Permission granted! You can now receive notifications.');
        
        // Also try to subscribe to OneSignal using v16 API
        if (window.OneSignal && window.OneSignal.User) {
          const pushSubscription = window.OneSignal.User.PushSubscription;
          if (pushSubscription) {
            const isSubscribed = await pushSubscription.optedIn;
            if (!isSubscribed && pushSubscription.optIn) {
              await pushSubscription.optIn();
              setTestResult('Permission granted and subscribed to OneSignal!');
            }
          }
        }
      } else {
        setPermission('denied');
        setTestResult('Permission denied. Please enable notifications in browser settings.');
      }
    } catch (error) {
      setTestResult('Error requesting permission: ' + error);
    } finally {
      setIsLoading(false);
    }
  };
  
  const debugOneSignal = async () => {
    setIsLoading(true);
    try {
      if (window.OneSignal) {
        const debugInfo: any = {};
        
        // Get all possible info
        try {
          debugInfo.serviceWorkerRegistration = !!(await navigator.serviceWorker.getRegistration());
          debugInfo.notificationPermission = Notification.permission;
          
          if (window.OneSignal.User) {
            debugInfo.onesignalId = await window.OneSignal.User.onesignalId;
            debugInfo.externalId = await window.OneSignal.User.externalId;
            
            if (window.OneSignal.User.PushSubscription) {
              debugInfo.subscribed = await window.OneSignal.User.PushSubscription.optedIn;
              debugInfo.token = await window.OneSignal.User.PushSubscription.token;
              debugInfo.subscriptionId = await window.OneSignal.User.PushSubscription.id;
            }
          }
          
          if (window.OneSignal.Notifications) {
            debugInfo.permissionNative = await window.OneSignal.Notifications.permission;
          }
          
          // Check if service worker is active
          const registration = await navigator.serviceWorker.getRegistration();
          if (registration) {
            debugInfo.serviceWorkerState = registration.active?.state;
            debugInfo.serviceWorkerScope = registration.scope;
          }
        } catch (e) {
          console.error('Debug error:', e);
        }
        
        setTestResult(`🔍 OneSignal Debug Info:
${JSON.stringify(debugInfo, null, 2)}

Service Worker: ${debugInfo.serviceWorkerRegistration ? '✅ Registered' : '❌ Not registered'}
SW State: ${debugInfo.serviceWorkerState || 'Unknown'}
Permission: ${debugInfo.notificationPermission}
Subscribed: ${debugInfo.subscribed}
Has Token: ${debugInfo.token ? 'Yes' : 'No'}

If Service Worker is not registered, notifications won't work!`);
      }
    } catch (error) {
      setTestResult('Debug error: ' + error);
    } finally {
      setIsLoading(false);
    }
  };

  const checkOneSignalStatus = async () => {
    setIsLoading(true);
    try {
      if (window.OneSignal) {
        // Use v16 API
        let isSubscribed = false;
        let userId = null;
        let pushToken = null;
        let playerId = null;
        
        // Try multiple methods to get the player ID
        try {
          // Method 1: From User object
          if (window.OneSignal.User) {
            const pushSubscription = window.OneSignal.User.PushSubscription;
            if (pushSubscription) {
              isSubscribed = (await pushSubscription.optedIn) || false;
              pushToken = await pushSubscription.token;
              playerId = await pushSubscription.id;
            }
            
            // Get OneSignal ID
            const onesignalId = await window.OneSignal.User.onesignalId;
            const externalId = await window.OneSignal.User.externalId;
            userId = externalId || onesignalId;
            
            // If no player ID yet, try onesignalId
            if (!playerId && onesignalId) {
              playerId = onesignalId;
            }
          }
          
          // Method 2: Legacy API fallback
          if (!playerId && (window.OneSignal as any).getUserId) {
            playerId = await (window.OneSignal as any).getUserId();
          }
        } catch (e) {
          console.log('Error getting player info:', e);
        }
        
        // Store player ID if available
        if (playerId) {
          window.localStorage.setItem('onesignal_player_id', playerId);
        }
        
        setTestResult(`OneSignal Status:
- Subscribed: ${isSubscribed}
- External ID: ${userId || 'Not set'}
- Player/OneSignal ID: ${playerId || 'Not set'}
- Push Token: ${pushToken ? 'Set' : 'Not set'}
- Permission: ${Notification.permission}

${!isSubscribed ? '⚠️ Not subscribed! Click "Subscribe to OneSignal" first.\n' : '✅ Subscribed to push notifications!\n'}
${playerId ? `✅ Player ID available: ${playerId}\nClick "Send Direct to Player ID" to test.` : '⚠️ No Player ID found. Try subscribing first.'}`);
      } else {
        setTestResult('OneSignal not loaded yet. Please refresh the page.');
      }
    } catch (error) {
      setTestResult('Error checking OneSignal status: ' + error);
    } finally {
      setIsLoading(false);
    }
  };
  
  const subscribeToOneSignal = async () => {
    setIsLoading(true);
    try {
      if (window.OneSignal) {
        // First ensure browser permission is granted
        if (Notification.permission !== 'granted') {
          const permission = await Notification.requestPermission();
          if (permission !== 'granted') {
            setTestResult('Browser notification permission denied. Please enable in settings.');
            setIsLoading(false);
            return;
          }
        }

        // Try v16 API
        if (window.OneSignal.User && window.OneSignal.User.PushSubscription) {
          const pushSubscription = window.OneSignal.User.PushSubscription;
          
          // Check current status
          const currentStatus = await pushSubscription.optedIn;
          console.log('Current subscription status:', currentStatus);
          
          if (!currentStatus) {
            // Opt in to push notifications
            await pushSubscription.optIn();
            console.log('Opted in to push notifications');
          }
          
          // Force a permission prompt if needed
          if (window.OneSignal.Notifications && window.OneSignal.Notifications.requestPermission) {
            await window.OneSignal.Notifications.requestPermission();
          }
          
          // Wait a bit for subscription to process
          await new Promise(resolve => setTimeout(resolve, 2000));
          
          // Get the IDs after subscribing
          const onesignalId = await window.OneSignal.User.onesignalId;
          const playerId = await pushSubscription.id || onesignalId;
          
          if (playerId) {
            window.localStorage.setItem('onesignal_player_id', playerId);
            setTestResult(`✅ Successfully subscribed!\nPlayer ID: ${playerId}\n\nNow try "Send Direct to Player ID"`);
          } else {
            setTestResult('Subscribed but no Player ID yet. Try checking status in a few seconds.');
          }
          
          // Refresh status
          setTimeout(() => checkOneSignalStatus(), 2000);
        } else {
          // Fallback method
          setTestResult('Trying alternative subscription method...');
          
          // Try to trigger the native OneSignal prompt
          if ((window.OneSignal as any).showNativePrompt) {
            await (window.OneSignal as any).showNativePrompt();
          } else if ((window.OneSignal as any).registerForPushNotifications) {
            await (window.OneSignal as any).registerForPushNotifications();
          }
          
          setTimeout(() => checkOneSignalStatus(), 2000);
        }
      } else {
        setTestResult('OneSignal not loaded. Please refresh the page.');
      }
    } catch (error) {
      console.error('Subscription error:', error);
      setTestResult('Error subscribing: ' + error);
    } finally {
      setIsLoading(false);
    }
  };

  const sendDirectToPlayer = async () => {
    setIsLoading(true);
    const playerId = window.localStorage.getItem('onesignal_player_id');
    
    if (!playerId) {
      setTestResult('No Player ID found. Click "Check OneSignal Status" first.');
      setIsLoading(false);
      return;
    }
    
    setTestResult(`Sending direct notification to player: ${playerId}...`);
    
    try {
      const response = await fetch('/api/notifications/test-direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId })
      });

      const result = await response.json();
      console.log('Direct notification response:', result);

      if (response.ok && result.success) {
        setTestResult(`✅ Notification sent successfully!
        
Notification ID: ${result.notification_id}
Recipients: ${result.recipients || 'Processing'}

⚠️ If you don't see the notification:

1. Check OneSignal Dashboard → Delivery tab
   - Look for notification ID: ${result.notification_id}
   - Check delivery status

2. Browser might be blocking:
   - Make sure Chrome is not in Do Not Disturb mode
   - Check if other sites' notifications work
   - Try closing and reopening the browser

3. Check browser console for errors

4. Try the native browser test button to confirm notifications work`);
      } else if (response.ok && result.recipients === 0) {
        setTestResult(`⚠️ Player ID not active. Try "Subscribe to OneSignal" first.`);
      } else if (!response.ok) {
        setTestResult('Failed to send direct notification: ' + JSON.stringify(result));
      } else {
        setTestResult(`Notification sent! ID: ${result.notification_id}`);
      }
    } catch (error) {
      setTestResult('Error sending direct notification: ' + error);
    } finally {
      setIsLoading(false);
    }
  };

  const sendTestToAll = async () => {
    setIsLoading(true);
    setTestResult('Sending test to all subscribed users...');
    
    try {
      const response = await fetch('/api/notifications/test-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: '🎯 Broadcast Test',
          message: 'This notification was sent to all subscribed users!',
        })
      });

      const result = await response.json();
      console.log('Broadcast response:', result);

      if (response.ok) {
        setTestResult(`Broadcast sent! Recipients: ${result.recipients || 'unknown'}`);
      } else {
        setTestResult('Failed to send broadcast: ' + JSON.stringify(result));
      }
    } catch (error) {
      setTestResult('Error sending broadcast: ' + error);
    } finally {
      setIsLoading(false);
    }
  };

  const sendTestNotification = async () => {
    setIsLoading(true);
    setTestResult('Sending test notification...');
    
    try {
      // First try native browser notification as immediate test
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('🎯 Browser Test Notification', {
          body: 'If you see this, browser notifications work! Now testing OneSignal...',
          icon: '/icon-192x192.png',
          badge: '/badge-72x72.png'
        });
        console.log('Browser notification sent');
      }
      
      // Try OneSignal client-side API first for immediate feedback
      if (window.OneSignal && window.OneSignal.Notifications) {
        try {
          await window.OneSignal.Notifications.requestPermission();
          // Create notification using OneSignal client API
          window.OneSignal.User.PushSubscription.optIn();
          console.log('OneSignal client-side notification requested');
        } catch (e) {
          console.log('OneSignal client notification error:', e);
        }
      }
      
      // Then try server-side OneSignal API
      const response = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send_immediate',
          title: '🎯 OneSignal Test Notification',
          message: 'Your OneSignal notifications are working! You\'ll receive reminders for your goals.',
          data: { test: true }
        })
      });

      const result = await response.json();
      console.log('Server notification response:', result);

      if (response.ok) {
        setTestResult('Test notifications sent! Browser notification should appear immediately. OneSignal notification may take a few seconds.');
      } else {
        setTestResult('Failed to send OneSignal notification. Error: ' + JSON.stringify(result));
      }
    } catch (error) {
      setTestResult('Error sending notification: ' + error);
    } finally {
      setIsLoading(false);
    }
  };

  const scheduleTestNotification = async () => {
    setIsLoading(true);
    setTestResult('Scheduling notification for 10 seconds from now...');
    
    try {
      const scheduledFor = new Date();
      scheduledFor.setSeconds(scheduledFor.getSeconds() + 10);
      
      const response = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'schedule',
          type: 'test',
          title: '⏰ Scheduled Test',
          message: 'This notification was scheduled 10 seconds ago!',
          scheduledFor: scheduledFor.toISOString(),
          data: { scheduled: true }
        })
      });

      if (response.ok) {
        setTestResult('Notification scheduled! You should receive it in 10 seconds.');
      } else {
        setTestResult('Failed to schedule notification. Check console for details.');
      }
    } catch (error) {
      setTestResult('Error scheduling notification: ' + error);
    } finally {
      setIsLoading(false);
    }
  };

  // Check permission on mount
  useState(() => {
    const timer = setTimeout(() => {
      checkPermission();
    }, 1000); // Give OneSignal time to initialize
    return () => clearTimeout(timer);
  });

  return (
    <div className="container mx-auto py-8 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5" />
            Notification Testing
          </CardTitle>
          <CardDescription>
            Test your notification setup to ensure reminders work correctly
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Permission Status */}
          <div className="p-4 rounded-lg bg-muted">
            <div className="flex items-center justify-between">
              <span className="font-medium">Permission Status:</span>
              <span className={`flex items-center gap-2 ${
                permission === 'granted' ? 'text-green-600' : 
                permission === 'denied' ? 'text-red-600' : 
                'text-yellow-600'
              }`}>
                {permission === 'granted' ? (
                  <>
                    <Check className="w-4 h-4" />
                    Granted
                  </>
                ) : permission === 'denied' ? (
                  <>
                    <X className="w-4 h-4" />
                    Denied
                  </>
                ) : (
                  permission
                )}
              </span>
            </div>
          </div>

          {/* Test Actions */}
          <div className="space-y-3">
            {permission !== 'granted' && (
              <Button 
                onClick={requestPermission} 
                disabled={isLoading}
                className="w-full"
              >
                <Bell className="w-4 h-4 mr-2" />
                Request Notification Permission
              </Button>
            )}

            <Button 
              onClick={checkOneSignalStatus} 
              disabled={isLoading}
              className="w-full"
              variant="secondary"
            >
              Check OneSignal Status
            </Button>

            <Button 
              onClick={debugOneSignal} 
              disabled={isLoading}
              className="w-full"
              variant="outline"
            >
              🔍 Debug OneSignal
            </Button>

            {permission === 'granted' && (
              <>
                <Button 
                  onClick={subscribeToOneSignal} 
                  disabled={isLoading}
                  className="w-full"
                  variant="outline"
                >
                  <Bell className="w-4 h-4 mr-2" />
                  Subscribe to OneSignal
                </Button>

                <Button 
                  onClick={sendTestNotification} 
                  disabled={isLoading}
                  className="w-full"
                  variant="outline"
                >
                  <Send className="w-4 h-4 mr-2" />
                  Send Test Notification Now
                </Button>

                <Button 
                  onClick={sendDirectToPlayer} 
                  disabled={isLoading}
                  className="w-full"
                  variant="default"
                >
                  <Send className="w-4 h-4 mr-2" />
                  Send Direct to Player ID
                </Button>

                <Button 
                  onClick={sendTestToAll} 
                  disabled={isLoading}
                  className="w-full"
                  variant="secondary"
                >
                  <Send className="w-4 h-4 mr-2" />
                  Send to All Subscribed Users
                </Button>

                <Button 
                  onClick={scheduleTestNotification} 
                  disabled={isLoading}
                  className="w-full"
                  variant="outline"
                >
                  <Bell className="w-4 h-4 mr-2" />
                  Schedule Test (10 seconds)
                </Button>
              </>
            )}
          </div>

          {/* Test Result */}
          {testResult && (
            <div className="p-4 rounded-lg bg-blue-50 text-blue-900">
              <p className="text-sm">{testResult}</p>
            </div>
          )}

          {/* Instructions */}
          <div className="text-sm text-muted-foreground space-y-2">
            <p>To test notifications:</p>
            <ol className="list-decimal list-inside space-y-1 ml-2">
              <li>Click "Request Notification Permission" if not already granted</li>
              <li>Allow notifications when prompted by your browser</li>
              <li>Click "Send Test Notification Now" to receive an immediate notification</li>
              <li>Try scheduling a notification to test delayed delivery</li>
            </ol>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}