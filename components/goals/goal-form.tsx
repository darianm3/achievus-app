'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { GoalCategory, GoalFrequency, GoalDirection, CreateGoalInput } from '@/types/goal';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Target, TrendingUp, TrendingDown, X } from 'lucide-react';
import { ActivitySelector } from '@/components/activities/activity-selector';

interface GoalFormProps {
  onSubmit: (goal: CreateGoalInput) => Promise<void>;
  onCancel?: () => void;
}

const categories: { value: GoalCategory; label: string }[] = [
  { value: 'fitness', label: 'Fitness' },
  { value: 'nutrition', label: 'Nutrition' },
  { value: 'productivity', label: 'Productivity' },
  { value: 'learning', label: 'Learning' },
  { value: 'health', label: 'Health' },
  { value: 'finance', label: 'Finance' },
  { value: 'relationships', label: 'Relationships' },
  { value: 'other', label: 'Other' }
];

const frequencies: { value: GoalFrequency; label: string }[] = [
  { value: 'one-time', label: 'One-time' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' }
];

export function GoalForm({ onSubmit, onCancel }: GoalFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState<CreateGoalInput>({
    goal_text: '',
    motivation: '',
    previous_attempts: undefined,
    category: undefined,
    target_value: undefined,
    target_unit: undefined,
    frequency: undefined,
    goal_direction: 'maximize',
    linked_activities: {
      activity_type_ids: [],
      activity_categories: [],
      new_activities: []
    }
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.goal_text.trim() || !formData.motivation.trim()) return;

    setIsLoading(true);
    try {
      await onSubmit(formData);
      setFormData({
        goal_text: '',
        motivation: '',
        previous_attempts: undefined,
        category: undefined,
        target_value: undefined,
        target_unit: undefined,
        frequency: undefined,
        goal_direction: 'maximize',
        linked_activities: {
          activity_type_ids: [],
          activity_categories: [],
          new_activities: []
        }
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="border-blue-200 bg-gradient-to-br from-blue-50/50 to-indigo-50/50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-blue-600" />
            <CardTitle>Create New Goal</CardTitle>
          </div>
          {onCancel && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onCancel}
              className="h-8 w-8"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
        <CardDescription>
          Set a specific, actionable goal that you can track daily, weekly, or monthly
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Tabs defaultValue="basic" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="basic">Basic Info</TabsTrigger>
              <TabsTrigger value="tracking">Tracking Details</TabsTrigger>
              <TabsTrigger value="activities">Activities</TabsTrigger>
            </TabsList>
            
            <TabsContent value="basic" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="goal_text">What's your goal?*</Label>
                <Textarea
                  id="goal_text"
                  placeholder="Be specific: 'Exercise for 30 minutes' instead of 'Exercise more'"
                  value={formData.goal_text}
                  onChange={(e) => setFormData({ ...formData, goal_text: e.target.value })}
                  required
                  className="min-h-[60px]"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="motivation">Why is this important to you?*</Label>
                <Textarea
                  id="motivation"
                  placeholder="Example: 'I want to exercise daily so I can have more energy to play with my kids and feel confident when I look in the mirror'"
                  value={formData.motivation}
                  onChange={(e) => setFormData({ ...formData, motivation: e.target.value })}
                  required
                  className="min-h-[80px]"
                />
                <p className="text-xs text-gray-500">
                  Your 'why' helps maintain motivation when things get tough
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <select
                    id="category"
                    className="w-full h-10 px-3 rounded-md border border-input bg-background"
                    value={formData.category || ''}
                    onChange={(e) => setFormData({ 
                      ...formData, 
                      category: e.target.value as GoalCategory || undefined 
                    })}
                  >
                    <option value="">Select category</option>
                    {categories.map(cat => (
                      <option key={cat.value} value={cat.value}>{cat.label}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="frequency">How often?</Label>
                  <select
                    id="frequency"
                    className="w-full h-10 px-3 rounded-md border border-input bg-background"
                    value={formData.frequency || ''}
                    onChange={(e) => setFormData({ 
                      ...formData, 
                      frequency: e.target.value as GoalFrequency || undefined 
                    })}
                  >
                    <option value="">Select frequency</option>
                    {frequencies.map(freq => (
                      <option key={freq.value} value={freq.value}>{freq.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="tracking" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Goal Type</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className={`p-3 rounded-lg border-2 transition-colors ${
                      formData.goal_direction === 'maximize' 
                        ? 'border-green-500 bg-green-50' 
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => setFormData({ ...formData, goal_direction: 'maximize' })}
                  >
                    <TrendingUp className="w-5 h-5 mb-1 mx-auto text-green-600" />
                    <div className="text-sm font-medium">Maximize</div>
                    <div className="text-xs text-gray-500">Do more of this</div>
                  </button>
                  <button
                    type="button"
                    className={`p-3 rounded-lg border-2 transition-colors ${
                      formData.goal_direction === 'minimize' 
                        ? 'border-orange-500 bg-orange-50' 
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => setFormData({ ...formData, goal_direction: 'minimize' })}
                  >
                    <TrendingDown className="w-5 h-5 mb-1 mx-auto text-orange-600" />
                    <div className="text-sm font-medium">Minimize</div>
                    <div className="text-xs text-gray-500">Do less of this</div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="target_value">Target Amount (optional)</Label>
                  <Input
                    id="target_value"
                    type="number"
                    placeholder="e.g., 30"
                    value={formData.target_value || ''}
                    onChange={(e) => setFormData({ 
                      ...formData, 
                      target_value: e.target.value ? Number(e.target.value) : undefined 
                    })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="target_unit">Unit</Label>
                  <Input
                    id="target_unit"
                    placeholder="e.g., minutes, miles, pages"
                    value={formData.target_unit || ''}
                    onChange={(e) => setFormData({ 
                      ...formData, 
                      target_unit: e.target.value || undefined 
                    })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="previous_attempts">Have you tried this before? (optional)</Label>
                <Textarea
                  id="previous_attempts"
                  placeholder="What obstacles did you face? Example: 'Tried gym membership but felt intimidated, home workouts but lacked accountability'"
                  value={formData.previous_attempts || ''}
                  onChange={(e) => setFormData({ ...formData, previous_attempts: e.target.value || undefined })}
                  className="min-h-[60px]"
                />
                <p className="text-xs text-gray-500">
                  Helps identify patterns and avoid repeating what didn't work
                </p>
              </div>
            </TabsContent>

            <TabsContent value="activities" className="space-y-4 mt-4">
              <ActivitySelector
                selectedActivityIds={formData.linked_activities?.activity_type_ids || []}
                selectedCategories={formData.linked_activities?.activity_categories || []}
                newActivities={formData.linked_activities?.new_activities || []}
                onActivityToggle={(activityId) => {
                  const currentIds = formData.linked_activities?.activity_type_ids || [];
                  const newIds = currentIds.includes(activityId)
                    ? currentIds.filter(id => id !== activityId)
                    : [...currentIds, activityId];
                  setFormData({
                    ...formData,
                    linked_activities: {
                      ...formData.linked_activities,
                      activity_type_ids: newIds
                    }
                  });
                }}
                onCategoryToggle={(category) => {
                  const currentCategories = formData.linked_activities?.activity_categories || [];
                  const newCategories = currentCategories.includes(category)
                    ? currentCategories.filter(cat => cat !== category)
                    : [...currentCategories, category];
                  setFormData({
                    ...formData,
                    linked_activities: {
                      ...formData.linked_activities,
                      activity_categories: newCategories
                    }
                  });
                }}
                onNewActivityAdd={(activity) => {
                  const currentNew = formData.linked_activities?.new_activities || [];
                  setFormData({
                    ...formData,
                    linked_activities: {
                      ...formData.linked_activities,
                      new_activities: [...currentNew, activity]
                    }
                  });
                }}
                onNewActivityRemove={(index) => {
                  const currentNew = formData.linked_activities?.new_activities || [];
                  setFormData({
                    ...formData,
                    linked_activities: {
                      ...formData.linked_activities,
                      new_activities: currentNew.filter((_, i) => i !== index)
                    }
                  });
                }}
              />
              <p className="text-xs text-gray-500">
                Link activities to automatically track progress toward this goal when you log them
              </p>
            </TabsContent>
          </Tabs>

          <div className="flex justify-between items-center pt-4 border-t">
            <div className="text-xs text-gray-500">
              * Required fields
            </div>
            <Button 
              type="submit" 
              disabled={isLoading || !formData.goal_text.trim() || !formData.motivation.trim()}
              size="lg"
            >
              {isLoading ? 'Creating...' : 'Create Goal'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}