'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { Loader2, Link, Unlink } from 'lucide-react';

interface ActivityType {
  id: string;
  name: string;
  display_name: string;
  category: string;
  icon?: string;
}

interface LinkedActivity {
  id: string;
  activity_type_id?: string;
  activity_category?: string;
  impact_direction: 'positive' | 'negative';
  impact_multiplier: number;
  activity_type?: ActivityType;
}

interface GoalActivityLinkerProps {
  goalId: string;
  goalText: string;
  goalDirection?: string;
  onLinksUpdated?: () => void;
}

export function GoalActivityLinker({ 
  goalId, 
  goalText,
  goalDirection = 'maximize',
  onLinksUpdated 
}: GoalActivityLinkerProps) {
  const [linkMode, setLinkMode] = useState<'category' | 'specific'>('category');
  const [activityTypes, setActivityTypes] = useState<Record<string, ActivityType[]>>({});
  const [linkedActivities, setLinkedActivities] = useState<LinkedActivity[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [selectedTypes, setSelectedTypes] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchData();
  }, [goalId]);

  const fetchData = async () => {
    try {
      // Fetch activity types
      const typesResponse = await fetch('/api/activity-types');
      if (!typesResponse.ok) throw new Error('Failed to fetch activity types');
      const typesData = await typesResponse.json();
      setActivityTypes(typesData.grouped_by_category);

      // Fetch linked activities
      const linkedResponse = await fetch(`/api/goals/${goalId}/activities`);
      if (!linkedResponse.ok) throw new Error('Failed to fetch linked activities');
      const linkedData = await linkedResponse.json();
      setLinkedActivities(linkedData.linked_activities || []);

      // Determine current link mode and selections
      if (linkedData.linked_activities && linkedData.linked_activities.length > 0) {
        const hasCategories = linkedData.linked_activities.some((la: LinkedActivity) => la.activity_category);
        const hasTypes = linkedData.linked_activities.some((la: LinkedActivity) => la.activity_type_id);
        
        if (hasCategories) {
          setLinkMode('category');
          const categories = new Set<string>(
            linkedData.linked_activities
              .filter((la: LinkedActivity) => la.activity_category)
              .map((la: LinkedActivity) => la.activity_category as string)
          );
          setSelectedCategories(categories);
        } else if (hasTypes) {
          setLinkMode('specific');
          const types = new Set<string>(
            linkedData.linked_activities
              .filter((la: LinkedActivity) => la.activity_type_id)
              .map((la: LinkedActivity) => la.activity_type_id as string)
          );
          setSelectedTypes(types);
        }
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load activity links');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveLinks = async () => {
    setIsSaving(true);
    try {
      // First, remove all existing links
      for (const linked of linkedActivities) {
        const params = linked.activity_type_id 
          ? `?activity_type_id=${linked.activity_type_id}`
          : `?activity_category=${linked.activity_category}`;
        
        await fetch(`/api/goals/${goalId}/activities${params}`, {
          method: 'DELETE',
        });
      }

      // Then add new links
      const impactDirection = goalDirection === 'minimize' ? 'negative' : 'positive';
      
      if (linkMode === 'category') {
        for (const category of selectedCategories) {
          await fetch(`/api/goals/${goalId}/activities`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              activity_category: category,
              impact_direction: impactDirection,
              impact_multiplier: 1
            }),
          });
        }
      } else {
        for (const typeId of selectedTypes) {
          await fetch(`/api/goals/${goalId}/activities`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              activity_type_id: typeId,
              impact_direction: impactDirection,
              impact_multiplier: 1
            }),
          });
        }
      }

      toast.success('Activity links updated successfully');
      
      if (onLinksUpdated) {
        onLinksUpdated();
      }
      
      // Refresh linked activities
      await fetchData();
    } catch (error) {
      console.error('Error saving links:', error);
      toast.error('Failed to save activity links');
    } finally {
      setIsSaving(false);
    }
  };

  const toggleCategory = (category: string) => {
    const newCategories = new Set(selectedCategories);
    if (newCategories.has(category)) {
      newCategories.delete(category);
    } else {
      newCategories.add(category);
    }
    setSelectedCategories(newCategories);
  };

  const toggleType = (typeId: string) => {
    const newTypes = new Set(selectedTypes);
    if (newTypes.has(typeId)) {
      newTypes.delete(typeId);
    } else {
      newTypes.add(typeId);
    }
    setSelectedTypes(newTypes);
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Link className="h-5 w-5" />
          Link Activities to Goal
        </CardTitle>
        <CardDescription>
          Choose which activities count towards: {goalText}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Link Mode Selection */}
        <RadioGroup value={linkMode} onValueChange={(value: any) => setLinkMode(value)}>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="category" id="category" />
            <Label htmlFor="category" className="cursor-pointer">
              Link entire categories (e.g., all cardio activities)
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="specific" id="specific" />
            <Label htmlFor="specific" className="cursor-pointer">
              Link specific activities only
            </Label>
          </div>
        </RadioGroup>

        {/* Category Selection */}
        {linkMode === 'category' && (
          <div className="space-y-3">
            <Label>Select Categories</Label>
            <div className="grid grid-cols-2 gap-3">
              {Object.keys(activityTypes).map((category) => (
                <div key={category} className="flex items-center space-x-2">
                  <Checkbox
                    id={category}
                    checked={selectedCategories.has(category)}
                    onCheckedChange={() => toggleCategory(category)}
                  />
                  <Label
                    htmlFor={category}
                    className="cursor-pointer capitalize"
                  >
                    {category} ({activityTypes[category].length} activities)
                  </Label>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Specific Activity Selection */}
        {linkMode === 'specific' && (
          <div className="space-y-3">
            <Label>Select Specific Activities</Label>
            {Object.entries(activityTypes).map(([category, types]) => (
              <div key={category} className="space-y-2">
                <p className="text-sm font-medium capitalize text-gray-600">{category}</p>
                <div className="grid grid-cols-2 gap-2 pl-4">
                  {types.map((type) => (
                    <div key={type.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={type.id}
                        checked={selectedTypes.has(type.id)}
                        onCheckedChange={() => toggleType(type.id)}
                      />
                      <Label
                        htmlFor={type.id}
                        className="cursor-pointer text-sm flex items-center gap-1"
                      >
                        <span>{type.icon}</span>
                        <span>{type.display_name}</span>
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Currently Linked */}
        {linkedActivities.length > 0 && (
          <div className="pt-4 border-t">
            <Label className="text-sm text-gray-600">Currently Linked:</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {linkedActivities.map((linked) => (
                <div
                  key={linked.id}
                  className="px-2 py-1 bg-gray-100 rounded-md text-sm flex items-center gap-1"
                >
                  {linked.activity_category ? (
                    <span className="capitalize">{linked.activity_category} (category)</span>
                  ) : linked.activity_type ? (
                    <>
                      <span>{linked.activity_type.icon}</span>
                      <span>{linked.activity_type.display_name}</span>
                    </>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Save Button */}
        <div className="flex justify-end gap-2">
          <Button
            onClick={handleSaveLinks}
            disabled={isSaving || (
              linkMode === 'category' ? selectedCategories.size === 0 : selectedTypes.size === 0
            )}
          >
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Link className="mr-2 h-4 w-4" />
                Save Links
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}