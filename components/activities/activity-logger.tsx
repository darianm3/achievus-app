'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Loader2, User } from 'lucide-react';

interface ActivityType {
  id: string;
  name: string;
  display_name: string;
  category: string;
  unit?: string;
  default_quantity?: number;
  icon?: string;
  is_positive?: boolean;
  quick_log: boolean;
}

interface ActivityLoggerProps {
  goalId?: string;
  onActivityLogged?: (activity: any) => void;
  onlyLinkedToGoals?: boolean;
}

export function ActivityLogger({ goalId, onActivityLogged, onlyLinkedToGoals = false }: ActivityLoggerProps) {
  const [activityTypes, setActivityTypes] = useState<Record<string, ActivityType[]>>({});
  const [userActivityTypes, setUserActivityTypes] = useState<ActivityType[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<ActivityType | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingTypes, setIsFetchingTypes] = useState(true);
  
  // Form fields
  const [quantity, setQuantity] = useState<number>(1);
  const [contextNote, setContextNote] = useState('');
  const [mood, setMood] = useState('');
  const [location, setLocation] = useState('');

  useEffect(() => {
    fetchActivityTypes();
  }, []);

  const fetchActivityTypes = async () => {
    try {
      if (onlyLinkedToGoals) {
        // Fetch only activities linked to user's goals
        const response = await fetch('/api/activities/linked-to-goals');
        if (!response.ok) throw new Error('Failed to fetch linked activities');
        
        const data = await response.json();
        
        if (data.activity_types && data.activity_types.length > 0) {
          // Group activities by category
          const grouped: Record<string, ActivityType[]> = {};
          data.activity_types.forEach((activity: any) => {
            if (!grouped[activity.category]) {
              grouped[activity.category] = [];
            }
            grouped[activity.category].push(activity);
          });
          setActivityTypes(grouped);
        } else {
          setActivityTypes({});
        }
      } else {
        // Original behavior - fetch all quick log activities
        const response = await fetch('/api/activity-types?quick_log=true&include_user=true');
        if (!response.ok) throw new Error('Failed to fetch activity types');
        
        const data = await response.json();
        setActivityTypes(data.grouped_by_category);
        // Store user activities separately for highlighting
        setUserActivityTypes(data.user_activities || []);
      }
    } catch (error) {
      console.error('Error fetching activity types:', error);
      toast.error('Failed to load activity types');
    } finally {
      setIsFetchingTypes(false);
    }
  };

  const handleQuickLog = (activity: ActivityType) => {
    setSelectedActivity(activity);
    setQuantity(activity.default_quantity || 1);
    setIsDialogOpen(true);
  };

  const handleLogActivity = async () => {
    if (!selectedActivity) return;

    setIsLoading(true);
    try {
      const response = await fetch('/api/activities/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activity_type: selectedActivity.name,
          quantity,
          context_note: contextNote || undefined,
          mood: mood || undefined,
          location: location || undefined,
        }),
      });

      if (!response.ok) throw new Error('Failed to log activity');

      const data = await response.json();
      
      // Show AI feedback if available
      if (data.ai_feedback) {
        toast.success(data.ai_feedback);
      } else {
        toast.success(`Logged ${selectedActivity.display_name}`);
      }

      // Notify parent component
      if (onActivityLogged) {
        onActivityLogged(data);
      }

      // Reset form
      setIsDialogOpen(false);
      setSelectedActivity(null);
      setContextNote('');
      setMood('');
      setLocation('');
      setQuantity(1);
    } catch (error) {
      console.error('Error logging activity:', error);
      toast.error('Failed to log activity');
    } finally {
      setIsLoading(false);
    }
  };

  const getCategoryEmoji = (category: string): string => {
    const emojis: Record<string, string> = {
      meals: '🍽️',
      exercise: '💪',
      hydration: '💧',
      substances: '🍺',
      productivity: '🎯',
      wellness: '🧘',
    };
    return emojis[category] || '📝';
  };

  const getMoodOptions = () => [
    { value: 'energetic', label: '😊 Energetic' },
    { value: 'tired', label: '😴 Tired' },
    { value: 'stressed', label: '😰 Stressed' },
    { value: 'relaxed', label: '😌 Relaxed' },
    { value: 'focused', label: '🎯 Focused' },
    { value: 'distracted', label: '🤔 Distracted' },
  ];

  if (isFetchingTypes) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Quick Activity Log</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Check if there are no linked activities */}
          {onlyLinkedToGoals && Object.keys(activityTypes).length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500 mb-2">No activities linked to your goals yet</p>
              <p className="text-sm text-gray-400">
                Go to your goals and link activities to start logging
              </p>
            </div>
          ) : (
            <>
              {/* Category Selection */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {Object.keys(activityTypes).map((category) => (
              <Button
                key={category}
                variant={selectedCategory === category ? 'default' : 'outline'}
                onClick={() => setSelectedCategory(category === selectedCategory ? null : category)}
                className="justify-start"
              >
                <span className="mr-2">{getCategoryEmoji(category)}</span>
                <span className="capitalize">{category}</span>
              </Button>
            ))}
          </div>

          {/* Activity Buttons */}
          {selectedCategory && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 mt-4">
              {activityTypes[selectedCategory].map((activity) => {
                const isUserActivity = userActivityTypes.some(ua => ua.id === activity.id);
                return (
                  <Button
                    key={activity.id}
                    variant="outline"
                    onClick={() => handleQuickLog(activity)}
                    className={`h-auto py-3 px-2 flex flex-col items-center gap-1 relative ${
                      isUserActivity 
                        ? 'bg-purple-50 border-purple-300 hover:bg-purple-100'
                        : activity.is_positive === true
                        ? 'hover:bg-green-50 hover:border-green-300'
                        : activity.is_positive === false
                        ? 'hover:bg-red-50 hover:border-red-300'
                        : 'hover:bg-gray-50'
                    }`}
                  >
                    {isUserActivity && (
                      <User className="absolute top-1 right-1 w-3 h-3 text-purple-600" />
                    )}
                    <span className="text-2xl">{activity.icon}</span>
                    <span className="text-xs text-center">{activity.display_name}</span>
                    {activity.unit && (
                      <span className="text-xs text-gray-500">({activity.unit})</span>
                    )}
                  </Button>
                );
              })}
            </div>
          )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Activity Details Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>
              <span className="mr-2">{selectedActivity?.icon}</span>
              {selectedActivity?.display_name}
            </DialogTitle>
            <DialogDescription>
              Add details to your activity log (all fields optional except quantity)
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="quantity" className="text-right">
                Quantity
              </Label>
              <Input
                id="quantity"
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="col-span-3"
                placeholder={`Number of ${selectedActivity?.unit || 'units'}`}
                min="0"
                step="0.1"
              />
            </div>

            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="context" className="text-right">
                Context
              </Label>
              <Textarea
                id="context"
                value={contextNote}
                onChange={(e) => setContextNote(e.target.value)}
                className="col-span-3"
                placeholder="e.g., 'Big Mac and fries', '30 min run in the park'"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="mood" className="text-right">
                Mood
              </Label>
              <select
                id="mood"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                className="col-span-3 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Select mood (optional)</option>
                {getMoodOptions().map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="location" className="text-right">
                Location
              </Label>
              <Input
                id="location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="col-span-3"
                placeholder="e.g., home, office, gym (optional)"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDialogOpen(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleLogActivity}
              disabled={isLoading || quantity <= 0}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Logging...
                </>
              ) : (
                'Log Activity'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}