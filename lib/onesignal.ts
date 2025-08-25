// OneSignal App ID - You'll need to get this from OneSignal dashboard
const ONESIGNAL_APP_ID = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID || '';

let isInitialized = false;

export const initializeOneSignal = async () => {
  if (typeof window === 'undefined' || isInitialized) return;
  
  // Skip initialization if no app ID is configured
  if (!ONESIGNAL_APP_ID || ONESIGNAL_APP_ID === 'your_onesignal_app_id_here') {
    console.warn('OneSignal App ID not configured. Skipping initialization.');
    console.warn('To enable notifications, set NEXT_PUBLIC_ONESIGNAL_APP_ID in your .env.local file');
    return;
  }
  
  try {
    // Wait for OneSignal to be available (loaded via script tag)
    let attempts = 0;
    while (!window.OneSignalDeferred && attempts < 20) {
      await new Promise(resolve => setTimeout(resolve, 100));
      attempts++;
    }

    if (!window.OneSignalDeferred) {
      // Fall back to react-onesignal if script tag method fails
      const OneSignalModule = await import('react-onesignal');
      const OneSignal = OneSignalModule.default;
      
      await OneSignal.init({
        appId: ONESIGNAL_APP_ID,
        notifyButton: {
          enable: false,
          prenotify: false,
          showCredit: false,
          text: {
            'tip.state.unsubscribed': 'Subscribe to notifications',
            'tip.state.subscribed': 'You\'re subscribed to notifications',
            'tip.state.blocked': 'You\'ve blocked notifications'
          }
        } as any,
        allowLocalhostAsSecureOrigin: true,
      });
    } else {
      // Use the script tag loaded OneSignal
      window.OneSignalDeferred = window.OneSignalDeferred || [];
      window.OneSignalDeferred.push(async function(OneSignal: any) {
        if (OneSignal.initialized) {
          isInitialized = true;
          return;
        }

        await OneSignal.init({
          appId: ONESIGNAL_APP_ID,
          notifyButton: {
            enable: false,
          },
          allowLocalhostAsSecureOrigin: true,
          serviceWorkerParam: {
            scope: "/",
            path: "/OneSignalSDKWorker.js"
          },
        });
      });
    }
    
    isInitialized = true;
    console.log('OneSignal initialized successfully');

    // Wait a bit for OneSignal to fully initialize
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Set external user ID to match Supabase user ID
    const userId = await getUserId();
    if (userId && window.OneSignal) {
      try {
        // Check subscription using v16 API
        if (window.OneSignal.User) {
          const pushSubscription = await window.OneSignal.User.PushSubscription;
          
          // Check if notifications are enabled
          let isSubscribed = false;
          if (pushSubscription && pushSubscription.optedIn !== undefined) {
            isSubscribed = pushSubscription.optedIn;
          }
          
          console.log('Push subscription status:', isSubscribed);
          
          if (!isSubscribed && pushSubscription && pushSubscription.optIn) {
            console.log('User not subscribed, opting in...');
            await pushSubscription.optIn();
          }
          
          // Set the external user ID using v16 API
          if ((window.OneSignal as any).login) {
            await (window.OneSignal as any).login(userId);
            console.log('Set external user ID via login:', userId);
          } else if (window.OneSignal.User.addAlias) {
            await window.OneSignal.User.addAlias("external_id", userId);
            console.log('Set external user ID via alias:', userId);
          }
          
          // Set tags
          if (window.OneSignal.User.addTags) {
            await window.OneSignal.User.addTags({ userId: userId });
          }
        }
      } catch (e) {
        console.log('Error setting up OneSignal user:', e);
      }
    }
  } catch (error: any) {
    // Handle specific error cases
    if (error?.message?.includes('already initialized')) {
      isInitialized = true;
      return;
    }
    
    if (error?.message?.includes('App not configured for web push')) {
      console.error('OneSignal Error: App not configured for web push.');
      console.error('Please check your OneSignal dashboard:');
      console.error('1. Go to Settings > Platforms');
      console.error('2. Add "Web Push" platform');
      console.error('3. Configure your site URL and settings');
      return;
    }
    
    console.error('Error initializing OneSignal:', error);
  }
};

export const requestNotificationPermission = async () => {
  if (typeof window === 'undefined') return false;
  
  try {
    // Use the global OneSignal object if available
    if (window.OneSignal) {
      if (window.OneSignal.Slidedown) {
        await window.OneSignal.Slidedown.promptPush();
      } else if ((window.OneSignal as any).showSlidedownPrompt) {
        await (window.OneSignal as any).showSlidedownPrompt();
      } else {
        // Fallback to native browser permission
        const permission = await Notification.requestPermission();
        return permission === 'granted';
      }
      return true;
    } else {
      // Fallback to native browser API
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }
  } catch (error) {
    console.error('Error requesting notification permission:', error);
    return false;
  }
};

export const setUserTags = async (tags: Record<string, string>) => {
  if (typeof window === 'undefined') return;
  
  try {
    if (window.OneSignal) {
      if (window.OneSignal.User && window.OneSignal.User.addTags) {
        await window.OneSignal.User.addTags(tags);
      } else if ((window.OneSignal as any).sendTags) {
        await (window.OneSignal as any).sendTags(tags);
      }
    }
  } catch (error) {
    console.error('Error setting user tags:', error);
  }
};

export const setExternalUserId = async (userId: string) => {
  if (typeof window === 'undefined') return;
  
  try {
    if (window.OneSignal) {
      if (window.OneSignal.User && window.OneSignal.User.addAlias) {
        await window.OneSignal.User.addAlias("external_id", userId);
      } else if ((window.OneSignal as any).setExternalUserId) {
        await (window.OneSignal as any).setExternalUserId(userId);
      }
    }
  } catch (error) {
    console.error('Error setting external user ID:', error);
  }
};

export const removeExternalUserId = async () => {
  if (typeof window === 'undefined') return;
  
  try {
    if (window.OneSignal) {
      if (window.OneSignal.User && window.OneSignal.User.removeAlias) {
        await window.OneSignal.User.removeAlias("external_id");
      } else if ((window.OneSignal as any).removeExternalUserId) {
        await (window.OneSignal as any).removeExternalUserId();
      }
    }
  } catch (error) {
    console.error('Error removing external user ID:', error);
  }
};

export const getNotificationPermissionStatus = async () => {
  if (typeof window === 'undefined') return 'default';
  
  try {
    // Use the browser's native Notification API instead
    if ('Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  } catch (error) {
    console.error('Error getting notification permission:', error);
    return 'default';
  }
};

// Helper function to get current user ID from Supabase
async function getUserId(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  
  const { createClient } = await import('@/lib/supabase/client');
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id || null;
}


// Function to schedule a notification (called from server-side)
export interface NotificationData {
  userId: string;
  title: string;
  message: string;
  data?: Record<string, any>;
  sendAfter?: Date; // For scheduling
  tags?: string[]; // For targeting specific users
}

// This will be called from our API routes
export async function sendNotification(data: NotificationData) {
  const response = await fetch('https://onesignal.com/api/v1/notifications', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Basic ${process.env.ONESIGNAL_REST_API_KEY}`,
    },
    body: JSON.stringify({
      app_id: process.env.ONESIGNAL_APP_ID,
      filters: [
        { field: 'tag', key: 'userId', relation: '=', value: data.userId }
      ],
      headings: { en: data.title },
      contents: { en: data.message },
      data: data.data,
      send_after: data.sendAfter?.toISOString(),
      chrome_web_icon: '/icon-192x192.png', // You'll need to add this icon
      chrome_web_badge: '/badge-72x72.png', // Optional badge icon
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to send notification: ${error}`);
  }

  return response.json();
}