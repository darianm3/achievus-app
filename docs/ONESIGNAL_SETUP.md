# OneSignal Setup Guide

## Overview
This guide walks you through setting up OneSignal for push notifications in the Wenze app.

## 1. Create OneSignal Account

1. Go to [OneSignal.com](https://onesignal.com) and sign up for a free account
2. Create a new app/project
3. Select "Web Push" as your platform

## 2. Configure Web Push Settings

### For All Browsers:
1. **Site Name**: Wenze (or your app name)
2. **Site URL**: 
   - Development: `http://localhost:3000`
   - Production: Your production URL
3. **Default Notification Icon URL**: Upload a 192x192px icon
4. **Badge Icon URL**: Upload a 72x72px badge (optional)

### For Safari (Optional):
1. You'll need an Apple Developer account
2. Generate a Safari Web Push certificate
3. Upload to OneSignal

## 3. Get Your API Keys

From the OneSignal Dashboard:

1. **App ID**: Settings → Keys & IDs → OneSignal App ID
2. **REST API Key**: Settings → Keys & IDs → REST API Key
3. **Safari Web ID** (if configured): Settings → Safari Web

## 4. Update Environment Variables

Add these to your `.env.local` file:

```env
# OneSignal Configuration
NEXT_PUBLIC_ONESIGNAL_APP_ID=your_onesignal_app_id_here
ONESIGNAL_APP_ID=your_onesignal_app_id_here
ONESIGNAL_REST_API_KEY=your_rest_api_key_here
NEXT_PUBLIC_ONESIGNAL_SAFARI_WEB_ID=your_safari_web_id_here_if_applicable
```

## 5. Add Required Icons

Create these icon files in your `public` folder:

1. `/public/icon-192x192.png` - Main notification icon
2. `/public/badge-72x72.png` - Badge icon (optional)

## 6. Test Notifications

1. Start your development server: `npm run dev`
2. Go to the Planning page (`/planning`)
3. You should see a notification permission banner
4. Click "Enable Notifications"
5. Accept the browser permission prompt
6. Save a planning session with a reminder time
7. Check OneSignal Dashboard → Delivery to see scheduled notifications

## 7. Production Deployment

Before deploying to production:

1. Update OneSignal site URL to your production domain
2. Enable HTTPS (required for production)
3. Update environment variables in your production environment (Vercel)
4. Test notification delivery on production

## Notification Types

The app sends the following notifications:

1. **Planning Reminder** - Evening reminder to plan tomorrow's goals
2. **Check-in Reminder** - Evening reminder to review today's progress
3. **Accountability Reminders** - Smart reminders based on patterns (future feature)
4. **Milestone Reviews** - Weekly/monthly milestone review reminders

## Troubleshooting

### Notifications not showing:
- Check browser notification permissions
- Verify OneSignal App ID is correct
- Check OneSignal Dashboard for delivery status
- Ensure user has notifications_enabled=true in database

### Scheduled notifications not sending:
- Verify REST API key is correct
- Check scheduled_notifications table for entries
- Look for errors in server logs
- Check OneSignal Dashboard → Delivery tab

### Development issues:
- OneSignal requires HTTPS in production but allows localhost
- Clear browser cache if permission state seems stuck
- Use incognito/private window to test fresh permission flow

## Database Schema

The notification system uses these tables:

- `notifications` - User notification preferences
- `scheduled_notifications` - Tracks scheduled OneSignal notifications
- `users.onesignal_player_id` - Links users to OneSignal players
- `users.notifications_enabled` - Global notification toggle

## API Endpoints

- `POST /api/notifications` - Manage notification operations
  - Actions: schedule, send_immediate, cancel, schedule_daily, update_preferences, save_player_id
- Notifications are automatically scheduled when:
  - User saves planning session
  - User completes check-in (schedules next day)

## Future Enhancements

- [ ] Email notifications as fallback
- [ ] SMS notifications (premium feature)
- [ ] Location-based reminders
- [ ] Custom notification sounds
- [ ] Rich notifications with action buttons
- [ ] Notification history/log viewer