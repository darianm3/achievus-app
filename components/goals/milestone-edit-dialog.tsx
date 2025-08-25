'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { 
  CalendarIcon, 
  Trophy, 
  Heart, 
  Plus, 
  Trash2, 
  Link, 
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Target
} from 'lucide-react';
import { format } from 'date-fns';
import { GoalCategory, MilestoneType, ReviewCadence } from '@/types/goals';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { ScrollArea } from '@/components/ui/scroll-area';

interface MilestoneEditDialogProps {
  milestone: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: (milestone: any) => void;
  existingGoals?: any[];
}

interface LinkedGoal {
  id: string;
  goal_text: string;
  frequency: string;
  weight: number;
  isNew?: boolean;
}

export function MilestoneEditDialog({ 
  milestone, 
  open, 
  onOpenChange, 
  onUpdate,
  existingGoals = [] 
}: MilestoneEditDialogProps) {
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [linkedGoals, setLinkedGoals] = useState<LinkedGoal[]>([]);
  const [aiSuggestions, setAiSuggestions] = useState<any[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  
  const [formData, setFormData] = useState({
    goal_text: milestone?.goal_text || '',
    motivation: milestone?.motivation || '',
    category: milestone?.category || '' as GoalCategory | '',
    milestone_type: milestone?.milestone_type || 'achievement' as MilestoneType,
    review_cadence: milestone?.review_cadence || 'none' as ReviewCadence,
    target_date: milestone?.target_date ? new Date(milestone.target_date) : undefined as Date | undefined,
  });

  const [newGoalForm, setNewGoalForm] = useState({
    text: '',
    frequency: 'weekly',
    showForm: false,
  });

  // Load linked goals when milestone changes
  useEffect(() => {
    if (milestone?.id) {
      loadLinkedGoals();
    }
  }, [milestone]);

  // Load AI suggestions when category or text changes
  useEffect(() => {
    if (formData.goal_text && currentStep === 2) {
      loadAiSuggestions();
    }
  }, [currentStep, formData.goal_text, formData.category]);

  const loadLinkedGoals = async () => {
    try {
      const response = await fetch(`/api/goals/${milestone.id}/connections`);
      if (response.ok) {
        const data = await response.json();
        setLinkedGoals(data.connections.map((c: any) => ({
          id: c.child_goal.id,
          goal_text: c.child_goal.goal_text,
          frequency: c.child_goal.frequency,
          weight: c.weight,
        })));
      }
    } catch (error) {
      console.error('Error loading linked goals:', error);
    }
  };

  const loadAiSuggestions = async () => {
    setLoadingSuggestions(true);
    try {
      const response = await fetch('/api/goals/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          milestone_text: formData.goal_text,
          category: formData.category,
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setAiSuggestions(data.suggestions);
      }
    } catch (error) {
      console.error('Error loading AI suggestions:', error);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleAddGoal = (goal: { text: string; frequency: string }) => {
    const newGoal: LinkedGoal = {
      id: `new-${Date.now()}`,
      goal_text: goal.text,
      frequency: goal.frequency,
      weight: 1.0 / (linkedGoals.length + 1),
      isNew: true,
    };
    
    // Redistribute weights equally
    const totalGoals = linkedGoals.length + 1;
    const equalWeight = 1.0 / totalGoals;
    
    setLinkedGoals([
      ...linkedGoals.map(g => ({ ...g, weight: equalWeight })),
      newGoal,
    ]);
    
    setNewGoalForm({ text: '', frequency: 'weekly', showForm: false });
  };

  const handleRemoveGoal = (goalId: string) => {
    const updatedGoals = linkedGoals.filter(g => g.id !== goalId);
    // Redistribute weights equally
    const equalWeight = updatedGoals.length > 0 ? 1.0 / updatedGoals.length : 1.0;
    setLinkedGoals(updatedGoals.map(g => ({ ...g, weight: equalWeight })));
  };

  const handleWeightChange = (goalId: string, newWeight: number) => {
    setLinkedGoals(linkedGoals.map(g => 
      g.id === goalId ? { ...g, weight: newWeight } : g
    ));
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      // Update milestone
      const response = await fetch(`/api/goals/${milestone.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal_text: formData.goal_text,
          motivation: formData.motivation,
          category: formData.category,
          milestone_type: formData.milestone_type,
          review_cadence: formData.milestone_type === 'identity' ? formData.review_cadence : 'none',
          target_date: formData.milestone_type === 'achievement' ? formData.target_date?.toISOString().split('T')[0] : null,
        }),
      });

      if (!response.ok) throw new Error('Failed to update milestone');

      // Handle goal updates
      for (const goal of linkedGoals) {
        if (goal.isNew) {
          // Create new goal
          const goalResponse = await fetch('/api/goals', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              goal_text: goal.goal_text,
              motivation: `Part of milestone: ${formData.goal_text}`,
              category: formData.category,
              frequency: goal.frequency,
              parent_goal_id: milestone.id,
            }),
          });

          if (goalResponse.ok) {
            const goalData = await goalResponse.json();
            // Create connection
            await fetch('/api/goals/connect', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                parent_goal_id: milestone.id,
                child_goal_id: goalData.goal.id,
                weight: goal.weight,
                contribution_type: 'both',
              }),
            });
          }
        } else {
          // Update existing connection weight
          await fetch(`/api/goals/connect`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              parent_goal_id: milestone.id,
              child_goal_id: goal.id,
              weight: goal.weight,
            }),
          });
        }
      }

      onUpdate({ ...milestone, ...formData });
      onOpenChange(false);
    } catch (error) {
      console.error('Error updating milestone:', error);
    } finally {
      setLoading(false);
    }
  };

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(
        "sm:max-w-[625px]",
        isMobile && "fixed bottom-0 top-auto max-h-[85vh] rounded-t-xl rounded-b-none animate-in slide-in-from-bottom"
      )}>
        <DialogHeader>
          <DialogTitle>Edit Milestone</DialogTitle>
          <DialogDescription>
            {currentStep === 1 ? "Update your milestone details" : "Manage linked goals"}
          </DialogDescription>
          <div className="flex gap-2 mt-4">
            <div className={cn(
              "h-2 flex-1 rounded-full transition-colors",
              currentStep >= 1 ? "bg-primary" : "bg-gray-200"
            )} />
            <div className={cn(
              "h-2 flex-1 rounded-full transition-colors",
              currentStep >= 2 ? "bg-primary" : "bg-gray-200"
            )} />
          </div>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] px-1">
          {currentStep === 1 ? (
            <div className="grid gap-4 py-4">
              {/* Milestone Type */}
              <div className="grid gap-3">
                <Label>Milestone Type</Label>
                <div className="grid grid-cols-2 gap-3">
                  <Card className={cn(
                    "cursor-pointer transition-all",
                    formData.milestone_type === 'achievement' && 'border-yellow-500 bg-yellow-50'
                  )} onClick={() => setFormData(prev => ({ ...prev, milestone_type: 'achievement' }))}>
                    <CardContent className="p-4">
                      <Trophy className="w-5 h-5 text-yellow-600 mb-2" />
                      <div className="font-semibold text-sm">Achievement</div>
                      <p className="text-xs text-gray-600 mt-1">One-time goal</p>
                    </CardContent>
                  </Card>
                  
                  <Card className={cn(
                    "cursor-pointer transition-all",
                    formData.milestone_type === 'identity' && 'border-purple-500 bg-purple-50'
                  )} onClick={() => setFormData(prev => ({ ...prev, milestone_type: 'identity' }))}>
                    <CardContent className="p-4">
                      <Heart className="w-5 h-5 text-purple-600 mb-2" />
                      <div className="font-semibold text-sm">Identity</div>
                      <p className="text-xs text-gray-600 mt-1">Ongoing lifestyle</p>
                    </CardContent>
                  </Card>
                </div>
              </div>

              {/* Goal Text */}
              <div className="grid gap-2">
                <Label htmlFor="goal_text">Milestone</Label>
                <Input
                  id="goal_text"
                  value={formData.goal_text}
                  onChange={(e) => setFormData(prev => ({ ...prev, goal_text: e.target.value }))}
                />
              </div>

              {/* Motivation */}
              <div className="grid gap-2">
                <Label htmlFor="motivation">Motivation</Label>
                <Textarea
                  id="motivation"
                  className="min-h-[80px]"
                  value={formData.motivation}
                  onChange={(e) => setFormData(prev => ({ ...prev, motivation: e.target.value }))}
                />
              </div>

              {/* Category and Date/Review */}
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Category</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, category: value as GoalCategory }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fitness">Fitness</SelectItem>
                      <SelectItem value="nutrition">Nutrition</SelectItem>
                      <SelectItem value="productivity">Productivity</SelectItem>
                      <SelectItem value="learning">Learning</SelectItem>
                      <SelectItem value="health">Health</SelectItem>
                      <SelectItem value="finance">Finance</SelectItem>
                      <SelectItem value="relationships">Relationships</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {formData.milestone_type === 'achievement' ? (
                  <div className="grid gap-2">
                    <Label>Target Date</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "justify-start text-left font-normal",
                            !formData.target_date && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {formData.target_date ? format(formData.target_date, "PP") : "Pick date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={formData.target_date}
                          onSelect={(date) => setFormData(prev => ({ ...prev, target_date: date }))}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                ) : (
                  <div className="grid gap-2">
                    <Label>Review</Label>
                    <Select
                      value={formData.review_cadence}
                      onValueChange={(value) => setFormData(prev => ({ ...prev, review_cadence: value as ReviewCadence }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="none">None</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="grid gap-4 py-4">
              {/* AI Suggestions */}
              {loadingSuggestions ? (
                <div className="text-center py-4 text-gray-500">
                  <Sparkles className="w-6 h-6 mx-auto mb-2 animate-pulse" />
                  <p className="text-sm">Generating suggestions...</p>
                </div>
              ) : aiSuggestions.length > 0 && (
                <div className="grid gap-2">
                  <Label className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    Suggested Goals
                  </Label>
                  <div className="grid gap-2">
                    {aiSuggestions.slice(0, 4).map((suggestion, idx) => (
                      <Card 
                        key={idx}
                        className="cursor-pointer hover:bg-gray-50 transition-colors"
                        onClick={() => handleAddGoal({ text: suggestion.text, frequency: suggestion.frequency })}
                      >
                        <CardContent className="p-3 flex items-center justify-between">
                          <div className="flex-1">
                            <p className="text-sm">{suggestion.text}</p>
                            <div className="flex gap-2 mt-1">
                              <Badge variant="outline" className="text-xs">
                                {suggestion.frequency}
                              </Badge>
                              {suggestion.isAI && (
                                <Badge variant="secondary" className="text-xs">
                                  AI
                                </Badge>
                              )}
                            </div>
                          </div>
                          <Plus className="w-4 h-4 text-gray-400" />
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Linked Goals */}
              <div className="grid gap-2">
                <Label>Linked Goals ({linkedGoals.length})</Label>
                {linkedGoals.length > 0 ? (
                  <div className="space-y-2">
                    {linkedGoals.map((goal) => (
                      <Card key={goal.id}>
                        <CardContent className="p-3">
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1">
                              <p className="text-sm font-medium">{goal.goal_text}</p>
                              <Badge variant="outline" className="mt-1">
                                {goal.frequency}
                              </Badge>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-red-500"
                              onClick={() => handleRemoveGoal(goal.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                          <div className="flex items-center gap-2">
                            <Label className="text-xs">Weight:</Label>
                            <Slider
                              value={[goal.weight * 100]}
                              onValueChange={([value]) => handleWeightChange(goal.id, value / 100)}
                              max={100}
                              step={5}
                              className="flex-1"
                            />
                            <span className="text-xs w-10 text-right">{Math.round(goal.weight * 100)}%</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Card className="border-dashed">
                    <CardContent className="p-6 text-center text-gray-500">
                      <Target className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm">No linked goals yet</p>
                      <p className="text-xs mt-1">Add goals to track progress</p>
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Add New Goal */}
              {!newGoalForm.showForm ? (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setNewGoalForm(prev => ({ ...prev, showForm: true }))}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Custom Goal
                </Button>
              ) : (
                <Card className="border-primary">
                  <CardContent className="p-4">
                    <div className="grid gap-3">
                      <Input
                        placeholder="Goal text (e.g., Exercise for 30 minutes)"
                        value={newGoalForm.text}
                        onChange={(e) => setNewGoalForm(prev => ({ ...prev, text: e.target.value }))}
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <Select
                          value={newGoalForm.frequency}
                          onValueChange={(value) => setNewGoalForm(prev => ({ ...prev, frequency: value }))}
                        >
                          <SelectTrigger className="flex-1">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="daily">Daily</SelectItem>
                            <SelectItem value="weekly">Weekly</SelectItem>
                            <SelectItem value="monthly">Monthly</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button
                          size="sm"
                          onClick={() => {
                            if (newGoalForm.text.trim()) {
                              handleAddGoal({ text: newGoalForm.text, frequency: newGoalForm.frequency });
                            }
                          }}
                          disabled={!newGoalForm.text.trim()}
                        >
                          Add
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setNewGoalForm({ text: '', frequency: 'weekly', showForm: false })}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Link Existing Goals */}
              {existingGoals.filter(g => g.goal_level !== 'milestone' && !linkedGoals.find(lg => lg.id === g.id)).length > 0 && (
                <div className="grid gap-2">
                  <Label>Link Existing Goals</Label>
                  <Select
                    onValueChange={(goalId) => {
                      const goal = existingGoals.find(g => g.id === goalId);
                      if (goal) {
                        handleAddGoal({ text: goal.goal_text, frequency: goal.frequency });
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a goal to link" />
                    </SelectTrigger>
                    <SelectContent>
                      {existingGoals
                        .filter(g => g.goal_level !== 'milestone' && !linkedGoals.find(lg => lg.id === g.id))
                        .map(goal => (
                          <SelectItem key={goal.id} value={goal.id}>
                            {goal.goal_text} ({goal.frequency})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}
        </ScrollArea>

        <DialogFooter className={cn(
          "flex justify-between",
          isMobile && "flex-col-reverse gap-2"
        )}>
          {currentStep === 2 && (
            <Button
              variant="outline"
              onClick={() => setCurrentStep(1)}
              disabled={loading}
              className={cn(isMobile && "w-full")}
            >
              <ChevronLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          )}
          <div className={cn(
            "flex gap-2",
            isMobile ? "w-full flex-col-reverse" : "ml-auto"
          )}>
            {currentStep === 1 ? (
              <Button
                onClick={() => setCurrentStep(2)}
                disabled={!formData.goal_text || !formData.motivation}
                className={cn(isMobile && "w-full")}
              >
                Next: Manage Goals
                <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <Button
                onClick={handleSubmit}
                disabled={loading}
                className={cn(isMobile && "w-full")}
              >
                {loading ? 'Updating...' : 'Save Changes'}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}