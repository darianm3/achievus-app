'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Loader2, Trash2, Clock, MapPin, Brain, TrendingUp, TrendingDown } from 'lucide-react';
import { format, isToday, isYesterday, formatDistanceToNow } from 'date-fns';

interface Activity {
  id: string;
  timestamp: string;
  quantity: number;
  context_note?: string;
  mood?: string;
  location?: string;
  activity_type: {
    id: string;
    name: string;
    display_name: string;
    category: string;
    unit?: string;
    icon?: string;
    is_positive?: boolean;
  };
}

interface ActivityHistoryProps {
  limit?: number;
  showPatterns?: boolean;
  onActivityDeleted?: (activityId: string) => void;
}

export function ActivityHistory({ 
  limit = 20, 
  showPatterns = true,
  onActivityDeleted 
}: ActivityHistoryProps) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [patterns, setPatterns] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    fetchActivities();
  }, [limit]);

  const fetchActivities = async () => {
    try {
      const response = await fetch(`/api/activities/history?limit=${limit}`);
      if (!response.ok) throw new Error('Failed to fetch activities');
      
      const data = await response.json();
      setActivities(data.activities);
      if (showPatterns && data.patterns) {
        setPatterns(data.patterns);
      }
    } catch (error) {
      console.error('Error fetching activities:', error);
      toast.error('Failed to load activity history');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (activityId: string) => {
    if (!confirm('Are you sure you want to delete this activity?')) {
      return;
    }

    setDeletingId(activityId);
    try {
      const response = await fetch(`/api/activities/${activityId}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete activity');

      setActivities(activities.filter(a => a.id !== activityId));
      toast.success('Activity deleted');
      
      if (onActivityDeleted) {
        onActivityDeleted(activityId);
      }
    } catch (error) {
      console.error('Error deleting activity:', error);
      toast.error('Failed to delete activity');
    } finally {
      setDeletingId(null);
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    
    if (isToday(date)) {
      return `Today at ${format(date, 'h:mm a')}`;
    } else if (isYesterday(date)) {
      return `Yesterday at ${format(date, 'h:mm a')}`;
    } else {
      return format(date, 'MMM d at h:mm a');
    }
  };

  const getRelativeTime = (timestamp: string) => {
    return formatDistanceToNow(new Date(timestamp), { addSuffix: true });
  };

  const getMoodEmoji = (mood: string) => {
    const emojis: Record<string, string> = {
      energetic: '😊',
      tired: '😴',
      stressed: '😰',
      relaxed: '😌',
      focused: '🎯',
      distracted: '🤔',
    };
    return emojis[mood] || '😐';
  };

  const getActivityColor = (activity: Activity) => {
    if (activity.activity_type.is_positive === true) {
      return 'border-green-200 bg-green-50';
    } else if (activity.activity_type.is_positive === false) {
      return 'border-red-200 bg-red-50';
    }
    return 'border-gray-200 bg-gray-50';
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  if (activities.length === 0) {
    return (
      <Card>
        <CardContent className="text-center py-8">
          <p className="text-gray-500">No activities logged yet</p>
          <p className="text-sm text-gray-400 mt-2">Start logging activities to see your history</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Patterns Card */}
      {showPatterns && patterns && patterns.common_sequences && patterns.common_sequences.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Brain className="h-4 w-4" />
              Detected Patterns
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {patterns.common_sequences.slice(0, 3).map((seq: any, index: number) => (
                <div key={index} className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">{seq.sequence}</span>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {seq.count} times
                    </Badge>
                    <span className="text-xs text-gray-500">
                      ~{seq.avg_time_gap_minutes} min apart
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Activity List */}
      <Card>
        <CardHeader>
          <CardTitle>Activity History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {activities.map((activity) => (
              <div
                key={activity.id}
                className={`p-3 rounded-lg border ${getActivityColor(activity)} transition-all hover:shadow-sm`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">{activity.activity_type.icon}</span>
                      <span className="font-medium text-sm">
                        {activity.activity_type.display_name}
                      </span>
                      {activity.quantity !== 1 && (
                        <Badge variant="outline" className="text-xs">
                          {activity.quantity} {activity.activity_type.unit || 'units'}
                        </Badge>
                      )}
                      {activity.activity_type.is_positive === true && (
                        <TrendingUp className="h-3 w-3 text-green-600" />
                      )}
                      {activity.activity_type.is_positive === false && (
                        <TrendingDown className="h-3 w-3 text-red-600" />
                      )}
                    </div>

                    {activity.context_note && (
                      <p className="text-sm text-gray-600 mt-1 italic">
                        "{activity.context_note}"
                      </p>
                    )}

                    <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        <span>{formatTimestamp(activity.timestamp)}</span>
                      </div>
                      
                      {activity.mood && (
                        <div className="flex items-center gap-1">
                          <span>{getMoodEmoji(activity.mood)}</span>
                          <span className="capitalize">{activity.mood}</span>
                        </div>
                      )}
                      
                      {activity.location && (
                        <div className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          <span className="capitalize">{activity.location}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDelete(activity.id)}
                    disabled={deletingId === activity.id}
                    className="text-gray-400 hover:text-red-600"
                  >
                    {deletingId === activity.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}