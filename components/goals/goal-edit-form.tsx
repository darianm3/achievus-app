'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Goal, GoalCategory, GoalFrequency, GoalDirection, UpdateGoalInput } from '@/types/goal';
import { ActivitySelector } from '@/components/activities/activity-selector';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { X, Activity, Plus } from 'lucide-react';

interface GoalEditFormProps {
  goal: Goal;
  onSubmit: (id: string, updates: UpdateGoalInput) => Promise<void>;
  onCancel: () => void;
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

const directions: { value: GoalDirection; label: string; description: string }[] = [
  { value: 'maximize', label: 'Maximize', description: 'More is better (e.g., exercise, reading)' },
  { value: 'minimize', label: 'Minimize', description: 'Less is better (e.g., junk food, screen time)' }
];

export function GoalEditForm({ goal, onSubmit, onCancel }: GoalEditFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showActivitySelector, setShowActivitySelector] = useState(false);
  const [loadingActivities, setLoadingActivities] = useState(true);
  
  // Initialize form data only once when component mounts
  const [formData, setFormData] = useState<UpdateGoalInput>(() => ({
    goal_text: goal.goal_text,
    motivation: goal.motivation,
    previous_attempts: goal.previous_attempts || undefined,
    category: goal.category || undefined,
    target_value: goal.target_value || undefined,
    target_unit: goal.target_unit || undefined,
    frequency: goal.frequency || undefined,
    goal_direction: goal.goal_direction || 'maximize'
  }));
  
  const [linkedActivities, setLinkedActivities] = useState<{
    activity_type_ids: string[];
    activity_categories: string[];
    new_activities: { display_name: string; category: string; unit?: string; icon?: string }[];
  }>({
    activity_type_ids: [],
    activity_categories: [],
    new_activities: []
  });
  
  const [activityDetails, setActivityDetails] = useState<Record<string, { display_name: string; unit?: string; icon?: string }>>({});

  useEffect(() => {
    // Fetch activities on mount
    fetchLinkedActivities();
  }, [goal.id]);

  useEffect(() => {
    // Handle escape key
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [onCancel]);

  const fetchLinkedActivities = async () => {
    if (!goal.id) {
      setLoadingActivities(false);
      return;
    }
    
    try {
      const response = await fetch(`/api/goals/${goal.id}/activities`);
      
      if (!response.ok) {
        console.error('Failed to fetch activities:', response.status);
        setLoadingActivities(false);
        return;
      }
      
      const data = await response.json();
      
      if (data.linked_activities) {
        const activityTypeIds = data.linked_activities
          .filter((la: any) => la.activity_type_id)
          .map((la: any) => la.activity_type_id);
        const categories = data.linked_activities
          .filter((la: any) => la.activity_category)
          .map((la: any) => la.activity_category);
        
        setLinkedActivities({
          activity_type_ids: activityTypeIds,
          activity_categories: categories,
          new_activities: []
        });

        // Fetch details for the linked activities
        if (activityTypeIds.length > 0) {
          const activityResponse = await fetch('/api/activity-types?include_user=true');
          const activityData = await activityResponse.json();
          
          const details: Record<string, { display_name: string; unit?: string; icon?: string }> = {};
          
          // Process both default and user activities
          const allActivities = [
            ...(activityData.default_activities || []),
            ...(activityData.user_activities || [])
          ];
          
          allActivities.forEach((activity: any) => {
            if (activityTypeIds.includes(activity.id)) {
              details[activity.id] = {
                display_name: activity.display_name,
                unit: activity.unit,
                icon: activity.icon
              };
            }
          });
          
          setActivityDetails(details);
        }
      } else {
        // No linked activities, ensure state is cleared
        setLinkedActivities({
          activity_type_ids: [],
          activity_categories: [],
          new_activities: []
        });
        setActivityDetails({});
      }
    } catch (error) {
      console.error('Error fetching linked activities:', error);
    } finally {
      setLoadingActivities(false);
    }
  };

  const handleSubmit = async () => {
    setIsLoading(true);
    try {
      // Update goal details
      await onSubmit(goal.id, formData);
      
      // Update linked activities
      await fetch(`/api/goals/${goal.id}/activities`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(linkedActivities)
      });
      
      onCancel(); // Close form after successful update
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
    >
      <div className="min-h-screen px-4 py-8 flex items-center justify-center">
        <Card className="w-full max-w-2xl bg-white relative max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
          <CardHeader className="flex flex-row items-center justify-between bg-white border-b shrink-0">
            <CardTitle>Edit Goal</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onCancel();
              }}
              className="h-8 w-8 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="overflow-y-auto flex-1 space-y-6 pt-6">
            {/* Goal Description - Most Important */}
            <div className="space-y-2">
              <Label htmlFor="goal_text">Goal Description*</Label>
              <Textarea
                id="goal_text"
                placeholder="What do you want to achieve?"
                value={formData.goal_text}
                onChange={(e) => setFormData({ ...formData, goal_text: e.target.value })}
                required
                className="min-h-[60px]"
              />
            </div>

            <Separator />

            {/* Linked Activities Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <Activity className="w-4 h-4" />
                Linked Activities
              </h3>
              
              {loadingActivities ? (
                <div className="text-center py-4">Loading linked activities...</div>
              ) : (
                <>
                  {/* Currently Linked Activities */}
                  {linkedActivities.activity_type_ids.length === 0 && linkedActivities.activity_categories.length === 0 ? (
                    <div className="p-4 border-2 border-dashed border-gray-200 rounded-lg text-center">
                      <p className="text-sm text-gray-500">No activities linked yet</p>
                      <p className="text-xs text-gray-400 mt-1">Click below to add activities</p>
                    </div>
                  ) : (
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                      <div className="space-y-2">
                        {linkedActivities.activity_type_ids.length > 0 && (
                          <div>
                            <span className="text-xs text-blue-700 font-medium">Specific Activities:</span>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {linkedActivities.activity_type_ids.map((id) => {
                                const activity = activityDetails[id];
                                return (
                                  <Badge key={id} variant="secondary" className="text-xs flex items-center gap-1">
                                    {activity?.icon && <span>{activity.icon}</span>}
                                    {activity?.display_name || 'Loading...'}
                                    {activity?.unit && <span className="text-gray-500">({activity.unit})</span>}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setLinkedActivities({
                                          ...linkedActivities,
                                          activity_type_ids: linkedActivities.activity_type_ids.filter(aid => aid !== id)
                                        });
                                      }}
                                      className="ml-1 hover:text-red-600"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </Badge>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {linkedActivities.activity_categories.length > 0 && (
                          <div>
                            <span className="text-xs text-blue-700 font-medium">Categories:</span>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {linkedActivities.activity_categories.map(cat => (
                                <Badge key={cat} variant="outline" className="text-xs">
                                  {cat}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setLinkedActivities({
                                        ...linkedActivities,
                                        activity_categories: linkedActivities.activity_categories.filter(c => c !== cat)
                                      });
                                    }}
                                    className="ml-1 hover:text-red-600"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Add Activities Button */}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowActivitySelector(!showActivitySelector);
                    }}
                    className="w-full"
                  >
                    {showActivitySelector ? (
                      <>
                        <X className="w-4 h-4 mr-2" />
                        Hide Activity Selector
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 mr-2" />
                        Add More Activities
                      </>
                    )}
                  </Button>

                  {/* Activity Selector - Only shown when expanded */}
                  {showActivitySelector && (
                    <div className="border rounded-lg p-4">
                      <ActivitySelector
                        selectedActivityIds={linkedActivities.activity_type_ids}
                        selectedCategories={linkedActivities.activity_categories}
                        newActivities={linkedActivities.new_activities}
                        onActivityToggle={(activityId) => {
                          const currentIds = linkedActivities.activity_type_ids;
                          const newIds = currentIds.includes(activityId)
                            ? currentIds.filter(id => id !== activityId)
                            : [...currentIds, activityId];
                          setLinkedActivities({
                            ...linkedActivities,
                            activity_type_ids: newIds
                          });
                        }}
                        onCategoryToggle={(category) => {
                          const currentCategories = linkedActivities.activity_categories;
                          const newCategories = currentCategories.includes(category)
                            ? currentCategories.filter(cat => cat !== category)
                            : [...currentCategories, category];
                          setLinkedActivities({
                            ...linkedActivities,
                            activity_categories: newCategories
                          });
                        }}
                        onNewActivityAdd={(activity) => {
                          setLinkedActivities({
                            ...linkedActivities,
                            new_activities: [...linkedActivities.new_activities, activity]
                          });
                        }}
                        onNewActivityRemove={(index) => {
                          setLinkedActivities({
                            ...linkedActivities,
                            new_activities: linkedActivities.new_activities.filter((_, i) => i !== index)
                          });
                        }}
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            <Separator />

            {/* Additional Settings */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-gray-600">Additional Settings</h3>
              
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
                  <Label htmlFor="frequency">Frequency</Label>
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

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="target_value">Target Value</Label>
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
                <Label>Goal Direction</Label>
                <div className="space-y-2">
                  {directions.map(dir => (
                    <label
                      key={dir.value}
                      className="flex items-start space-x-3 cursor-pointer p-3 border rounded-lg hover:bg-gray-50"
                    >
                      <input
                        type="radio"
                        name="goal_direction"
                        value={dir.value}
                        checked={formData.goal_direction === dir.value}
                        onChange={(e) => setFormData({ 
                          ...formData, 
                          goal_direction: e.target.value as GoalDirection 
                        })}
                        className="mt-1"
                      />
                      <div>
                        <div className="font-medium">{dir.label}</div>
                        <div className="text-sm text-gray-600">{dir.description}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <Separator />

            {/* Motivation - At Bottom */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-gray-600">Motivation & Context</h3>
              
              <div className="space-y-2">
                <Label htmlFor="motivation">Why This Matters To You*</Label>
                <Textarea
                  id="motivation"
                  placeholder="Be specific about how achieving this will improve your life"
                  value={formData.motivation || ''}
                  onChange={(e) => setFormData({ ...formData, motivation: e.target.value })}
                  required
                  className="min-h-[100px]"
                />
                <p className="text-xs text-gray-500">
                  This helps your AI coach understand your deeper motivations and provide better accountability
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="previous_attempts">Previous Attempts & Why They Failed (Optional)</Label>
                <Textarea
                  id="previous_attempts"
                  placeholder="What have you tried and why did it fail? Be specific about the obstacles you faced."
                  value={formData.previous_attempts || ''}
                  onChange={(e) => setFormData({ ...formData, previous_attempts: e.target.value || undefined })}
                  className="min-h-[80px]"
                />
                <p className="text-xs text-gray-500">
                  Helps the AI understand your specific obstacles and avoid repeating failed strategies
                </p>
              </div>
            </div>

          </CardContent>
          <div className="flex gap-2 p-6 border-t bg-white shrink-0">
            <Button disabled={isLoading} onClick={handleSubmit}>
              {isLoading ? 'Updating...' : 'Update Goal'}
            </Button>
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}