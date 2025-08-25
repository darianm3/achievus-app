-- Create table to track scheduled notifications
CREATE TABLE IF NOT EXISTS scheduled_notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    notification_type TEXT NOT NULL,
    onesignal_id TEXT, -- OneSignal notification ID for cancellation
    scheduled_for TIMESTAMP WITH TIME ZONE NOT NULL,
    sent_at TIMESTAMP WITH TIME ZONE,
    status TEXT DEFAULT 'scheduled', -- scheduled, sent, cancelled, failed
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for efficient queries
CREATE INDEX idx_scheduled_notifications_user_id ON scheduled_notifications(user_id);
CREATE INDEX idx_scheduled_notifications_scheduled_for ON scheduled_notifications(scheduled_for);
CREATE INDEX idx_scheduled_notifications_status ON scheduled_notifications(status);

-- Add RLS policies
ALTER TABLE scheduled_notifications ENABLE ROW LEVEL SECURITY;

-- Users can only see their own scheduled notifications
CREATE POLICY "Users can view own scheduled notifications" ON scheduled_notifications
    FOR SELECT USING (auth.uid() = user_id);

-- Only the system (service role) can insert/update/delete scheduled notifications
CREATE POLICY "Service role can manage scheduled notifications" ON scheduled_notifications
    FOR ALL USING (auth.role() = 'service_role');

-- Add trigger to update updated_at
CREATE OR REPLACE FUNCTION update_scheduled_notifications_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_scheduled_notifications_updated_at
    BEFORE UPDATE ON scheduled_notifications
    FOR EACH ROW
    EXECUTE FUNCTION update_scheduled_notifications_updated_at();

-- Add OneSignal player ID to users table for direct targeting
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS onesignal_player_id TEXT,
ADD COLUMN IF NOT EXISTS notifications_enabled BOOLEAN DEFAULT false;

-- Add index for OneSignal player ID
CREATE INDEX IF NOT EXISTS idx_users_onesignal_player_id ON users(onesignal_player_id);