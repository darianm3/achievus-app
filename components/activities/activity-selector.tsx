'use client';

import { useState, useEffect } from 'react';
import { ActivityType, GroupedActivityTypes } from '@/types/activity';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, X, Check, Search, User, Globe } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { EmojiPicker } from '@/components/ui/emoji-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface ActivitySelectorProps {
  selectedActivityIds: string[];
  selectedCategories: string[];
  newActivities: { display_name: string; category: string; unit?: string; icon?: string }[];
  onActivityToggle: (activityId: string) => void;
  onCategoryToggle: (category: string) => void;
  onNewActivityAdd: (activity: { display_name: string; category: string; unit?: string; icon?: string }) => void;
  onNewActivityRemove: (index: number) => void;
}

export function ActivitySelector({
  selectedActivityIds,
  selectedCategories,
  newActivities,
  onActivityToggle,
  onCategoryToggle,
  onNewActivityAdd,
  onNewActivityRemove
}: ActivitySelectorProps) {
  const [activityTypes, setActivityTypes] = useState<GroupedActivityTypes>({});
  const [userActivityTypes, setUserActivityTypes] = useState<GroupedActivityTypes>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [showNewActivityDialog, setShowNewActivityDialog] = useState(false);
  const [newActivityForm, setNewActivityForm] = useState({
    display_name: '',
    category: '',
    unit: 'times',
    icon: '🎯'
  });
  const [showUserActivities, setShowUserActivities] = useState(true);

  useEffect(() => {
    fetchActivityTypes();
  }, []);

  const fetchActivityTypes = async () => {
    try {
      const response = await fetch('/api/activity-types?include_user=true');
      const data = await response.json();
      
      // Separate user and default activities
      const userActivities = data.user_activities || [];
      const defaultActivities = data.default_activities || [];
      
      // Group user activities by category
      const userGrouped = userActivities.reduce((acc: GroupedActivityTypes, activity: ActivityType) => {
        if (!acc[activity.category]) {
          acc[activity.category] = [];
        }
        acc[activity.category].push(activity);
        return acc;
      }, {});
      
      // Group default activities by category
      const defaultGrouped = defaultActivities.reduce((acc: GroupedActivityTypes, activity: ActivityType) => {
        if (!acc[activity.category]) {
          acc[activity.category] = [];
        }
        acc[activity.category].push(activity);
        return acc;
      }, {});
      
      setUserActivityTypes(userGrouped);
      setActivityTypes(defaultGrouped);
    } catch (error) {
      console.error('Error fetching activity types:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddNewActivity = () => {
    if (!newActivityForm.display_name || !newActivityForm.category) return;
    
    onNewActivityAdd({
      display_name: newActivityForm.display_name,
      category: newActivityForm.category,
      unit: newActivityForm.unit || undefined,
      icon: newActivityForm.icon || undefined
    });
    
    setNewActivityForm({ display_name: '', category: '', unit: 'times', icon: '🎯' });
    setShowNewActivityDialog(false);
    // Refresh activities to show the new one
    fetchActivityTypes();
  };

  const filterActivities = (types: GroupedActivityTypes) => {
    return Object.entries(types).reduce((acc, [category, activities]) => {
      const filtered = activities.filter(activity => 
        activity.display_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
      if (filtered.length > 0) {
        acc[category] = filtered;
      }
      return acc;
    }, {} as GroupedActivityTypes);
  };
  
  const filteredActivityTypes = filterActivities(activityTypes);
  const filteredUserActivityTypes = filterActivities(userActivityTypes);

  const allCategories = [...new Set([...Object.keys(activityTypes), ...Object.keys(userActivityTypes)])];
  const commonCategories = ['meals', 'exercise', 'productivity', 'wellness', 'substances', 'hydration'];
  const commonUnits = ['times', 'minutes', 'hours', 'sessions', 'glasses', 'servings', 'pages', 'chapters', 'miles', 'kilometers', 'pounds', 'kilograms'];

  if (isLoading) {
    return <div className="text-center py-4">Loading activities...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label>Link Activities to Track Progress</Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowNewActivityDialog(true)}
        >
          <Plus className="w-4 h-4 mr-1" />
          Create New Activity
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input
          placeholder="Search activities..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      <Tabs defaultValue="specific" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="specific">Specific Activities</TabsTrigger>
          <TabsTrigger value="categories">Activity Categories</TabsTrigger>
        </TabsList>

        <TabsContent value="specific" className="space-y-3 mt-4">
          <div className="max-h-[300px] overflow-y-auto space-y-3 pr-2">
            {Object.keys(filteredUserActivityTypes).length > 0 && (
              <div className="space-y-2 pb-3 border-b">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium text-gray-600 flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Your Custom Activities
                  </h4>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowUserActivities(!showUserActivities)}
                  >
                    {showUserActivities ? 'Hide' : 'Show'}
                  </Button>
                </div>
                {showUserActivities && Object.entries(filteredUserActivityTypes).map(([category, activities]) => (
                  <div key={`user-${category}`} className="space-y-2">
                    <h5 className="text-xs font-medium capitalize text-gray-500 pl-6">
                      {category.replace('_', ' ')}
                    </h5>
                    <div className="grid grid-cols-2 gap-2">
                      {activities.map((activity) => (
                        <button
                          key={activity.id}
                          type="button"
                          onClick={() => onActivityToggle(activity.id)}
                          className={`p-2 text-left rounded-lg border transition-all bg-purple-50/50 ${
                            selectedActivityIds.includes(activity.id)
                              ? 'border-purple-500 bg-purple-100'
                              : 'border-purple-200 hover:border-purple-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {activity.icon && <span>{activity.icon}</span>}
                              <span className="text-sm">{activity.display_name}</span>
                            </div>
                            {selectedActivityIds.includes(activity.id) && (
                              <Check className="w-4 h-4 text-purple-500" />
                            )}
                          </div>
                          {activity.unit && (
                            <div className="text-xs text-gray-500 mt-1">
                              Track in {activity.unit}
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            <div className="space-y-2">
              <h4 className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <Globe className="w-4 h-4" />
                Default Activities
              </h4>
            </div>
            {Object.entries(filteredActivityTypes).map(([category, activities]) => (
              <div key={category} className="space-y-2">
                <h4 className="text-sm font-medium capitalize text-gray-600">
                  {category.replace('_', ' ')}
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {activities.map((activity) => (
                    <button
                      key={activity.id}
                      type="button"
                      onClick={() => onActivityToggle(activity.id)}
                      className={`p-2 text-left rounded-lg border transition-all ${
                        selectedActivityIds.includes(activity.id)
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {activity.icon && <span>{activity.icon}</span>}
                          <span className="text-sm">{activity.display_name}</span>
                        </div>
                        {selectedActivityIds.includes(activity.id) && (
                          <Check className="w-4 h-4 text-blue-500" />
                        )}
                      </div>
                      {activity.unit && (
                        <div className="text-xs text-gray-500 mt-1">
                          Track in {activity.unit}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="categories" className="space-y-3 mt-4">
          <p className="text-sm text-gray-600">
            Select entire categories to track any activity within them
          </p>
          <div className="grid grid-cols-2 gap-2">
            {allCategories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => onCategoryToggle(category)}
                className={`p-3 rounded-lg border transition-all ${
                  selectedCategories.includes(category)
                    ? 'border-green-500 bg-green-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium capitalize">
                    All {category.replace('_', ' ')} Activities
                  </span>
                  {selectedCategories.includes(category) && (
                    <Check className="w-4 h-4 text-green-500" />
                  )}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {(activityTypes[category]?.length || 0) + (userActivityTypes[category]?.length || 0)} activities
                </div>
              </button>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {newActivities.length > 0 && (
        <div className="space-y-2">
          <Label className="text-sm">New Activities to Create</Label>
          <div className="space-y-2">
            {newActivities.map((activity, index) => (
              <div key={index} className="flex items-center justify-between p-2 rounded-lg bg-purple-50 border border-purple-200">
                <div className="flex items-center gap-2">
                  {activity.icon && <span>{activity.icon}</span>}
                  <span className="text-sm font-medium">{activity.display_name}</span>
                  <Badge variant="outline" className="text-xs">
                    {activity.category}
                  </Badge>
                  {activity.unit && (
                    <span className="text-xs text-gray-500">({activity.unit})</span>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => onNewActivityRemove(index)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <Dialog open={showNewActivityDialog} onOpenChange={setShowNewActivityDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Activity Type</DialogTitle>
            <DialogDescription>
              Define a custom activity that you want to track for this goal
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-activity-name">Activity Name*</Label>
              <Input
                id="new-activity-name"
                placeholder="e.g., Morning Yoga, Cardio Sessions, Read Fiction"
                value={newActivityForm.display_name}
                onChange={(e) => setNewActivityForm({ ...newActivityForm, display_name: e.target.value })}
              />
              <p className="text-xs text-gray-500">
                Create your own version of activities with custom units (e.g., "Cardio Sessions" instead of "Cardio Minutes")
              </p>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="new-activity-category">Category*</Label>
                <Select
                  value={newActivityForm.category}
                  onValueChange={(value) => setNewActivityForm({ ...newActivityForm, category: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {commonCategories.map(cat => (
                      <SelectItem key={cat} value={cat}>
                        {cat.charAt(0).toUpperCase() + cat.slice(1)}
                      </SelectItem>
                    ))}
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="new-activity-unit">Unit*</Label>
                <Select
                  value={newActivityForm.unit}
                  onValueChange={(value) => setNewActivityForm({ ...newActivityForm, unit: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select unit" />
                  </SelectTrigger>
                  <SelectContent>
                    {commonUnits.map(unit => (
                      <SelectItem key={unit} value={unit}>
                        {unit}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500">
                  Choose how you want to track this activity
                </p>
              </div>
            </div>
            
            <div className="space-y-2">
              <Label>Icon*</Label>
              <EmojiPicker
                value={newActivityForm.icon}
                onChange={(emoji) => setNewActivityForm({ ...newActivityForm, icon: emoji })}
                placeholder="Choose an icon"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowNewActivityDialog(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleAddNewActivity}
                disabled={!newActivityForm.display_name || !newActivityForm.category}
              >
                Add Activity
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}