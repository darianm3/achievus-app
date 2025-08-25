'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, X, Loader2, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';

interface QuickGoal {
  goal_text: string;
  goal_type: 'binary' | 'maximize' | 'minimize';
  target_value?: number;
  target_unit?: string;
}

interface QuickAddGoalsProps {
  onSave: () => void;
  onCancel: () => void;
}

export function QuickAddGoals({ onSave, onCancel }: QuickAddGoalsProps) {
  const [goals, setGoals] = useState<QuickGoal[]>([{ goal_text: '', goal_type: 'binary' }]);
  const [isSaving, setIsSaving] = useState(false);
  const today = format(new Date(), 'yyyy-MM-dd');

  const addGoal = () => {
    setGoals([...goals, { goal_text: '', goal_type: 'binary' }]);
  };

  const removeGoal = (index: number) => {
    setGoals(goals.filter((_, i) => i !== index));
  };

  const updateGoal = (index: number, updates: Partial<QuickGoal>) => {
    const newGoals = [...goals];
    newGoals[index] = { ...newGoals[index], ...updates };
    setGoals(newGoals);
  };

  const handleSave = async () => {
    const validGoals = goals.filter(g => g.goal_text.trim() !== '');
    if (validGoals.length === 0) return;

    setIsSaving(true);
    try {
      // First, fetch existing goals for today
      const existingResponse = await fetch(`/api/planning?date=${today}`);
      let existingGoals = [];
      
      if (existingResponse.ok) {
        const data = await existingResponse.json();
        if (data.checkin?.goals_planned) {
          existingGoals = data.checkin.goals_planned;
        }
      }

      // Create new goals with unique IDs
      const newGoals = validGoals.map((goal, index) => ({
        id: `quick-${Date.now()}-${index}`,
        goal_text: goal.goal_text,
        goal_type: goal.goal_type,
        target_value: goal.target_value || null,
        target_unit: goal.target_unit || null,
        category: null,
        frequency: 'daily',
        motivation: 'Quick goal for today'
      }));

      // Merge with existing goals
      const allGoals = [...existingGoals, ...newGoals];

      const response = await fetch('/api/planning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: today,
          goals_planned: allGoals,
          commitment_note: existingGoals.length > 0 ? 'Additional goals added for today' : 'Quick goals added for today',
          ai_motivation: null,
          reminder_time: null
        })
      });

      if (response.ok) {
        onSave();
      }
    } catch (error) {
      console.error('Error saving quick goals:', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Add Goals for Today</CardTitle>
        <CardDescription>
          Add some quick goals to track for today
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5" />
            <div className="text-sm text-amber-800">
              <p className="font-medium">No evening planning done yesterday</p>
              <p>Let's quickly add some goals for today. For better results, try to plan your goals the evening before.</p>
            </div>
          </div>
        </div>

        {goals.map((goal, index) => (
          <div key={index} className="space-y-3 p-4 border rounded-lg">
            <div className="flex items-start gap-2">
              <div className="flex-1 space-y-3">
                <div>
                  <Label>Goal {index + 1}</Label>
                  <Input
                    placeholder="e.g., Complete morning workout"
                    value={goal.goal_text}
                    onChange={(e) => updateGoal(index, { goal_text: e.target.value })}
                  />
                </div>

                <div className="flex gap-2">
                  <div className="flex-1">
                    <Label>Type</Label>
                    <Select
                      value={goal.goal_type}
                      onValueChange={(value: 'binary' | 'maximize' | 'minimize') => 
                        updateGoal(index, { goal_type: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="binary">Yes/No</SelectItem>
                        <SelectItem value="maximize">Maximize (reach target)</SelectItem>
                        <SelectItem value="minimize">Minimize (stay under)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {goal.goal_type !== 'binary' && (
                    <>
                      <div className="w-24">
                        <Label>Target</Label>
                        <Input
                          type="number"
                          placeholder="0"
                          value={goal.target_value || ''}
                          onChange={(e) => updateGoal(index, { 
                            target_value: e.target.value ? parseFloat(e.target.value) : undefined 
                          })}
                        />
                      </div>
                      <div className="w-32">
                        <Label>Unit</Label>
                        <Input
                          placeholder="minutes"
                          value={goal.target_unit || ''}
                          onChange={(e) => updateGoal(index, { target_unit: e.target.value })}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
              {goals.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeGoal(index)}
                  className="mt-6"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        ))}

        <Button
          variant="outline"
          onClick={addGoal}
          className="w-full"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Another Goal
        </Button>

        <div className="flex gap-2 pt-4">
          <Button
            variant="outline"
            onClick={onCancel}
            disabled={isSaving}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving || goals.every(g => !g.goal_text.trim())}
            className="flex-1"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Goals for Today'
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}