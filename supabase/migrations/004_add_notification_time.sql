-- Add notification_time column to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS notification_time TIME DEFAULT '20:00:00';

-- Add comment for clarity
COMMENT ON COLUMN users.notification_time IS 'Default time for daily notifications (24-hour format)';