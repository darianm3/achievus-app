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
  DialogTrigger,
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
import { CalendarIcon, Target, Trophy, Mountain, Plus, Sparkles, Heart, Flag, ChevronLeft, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { GoalCategory, MilestoneType, ReviewCadence } from '@/types/goals';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ScrollArea } from '@/components/ui/scroll-area';

interface MilestoneCreatorProps {
  onMilestoneCreated?: (milestone: any) => void;
  existingGoals?: any[];
}

export function MilestoneCreator({ onMilestoneCreated, existingGoals = [] }: MilestoneCreatorProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [suggestedGoals, setSuggestedGoals] = useState<any[]>([]);
  const [aiSuggestions, setAiSuggestions] = useState<any[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [simplifiedGoalForm, setSimplifiedGoalForm] = useState({
    text: '',
    frequency: 'weekly',
    showForm: false,
  });
  const [formData, setFormData] = useState({
    goal_text: '',
    motivation: '',
    category: '' as GoalCategory | '',
    milestone_type: 'achievement' as MilestoneType,
    review_cadence: 'none' as ReviewCadence,
    target_date: undefined as Date | undefined,
    child_goal_ids: [] as string[],
    new_goals: [] as { text: string; frequency: string }[],
  });

  // Goal suggestions based on milestone type
  const goalSuggestions: Record<string, { text: string; frequency: string }[]> = {
    fitness: [
      { text: 'Exercise for 30 minutes', frequency: 'daily' },
      { text: 'Complete strength training workout', frequency: 'weekly' },
      { text: 'Track calories and macros', frequency: 'daily' },
      { text: 'Get 8 hours of sleep', frequency: 'daily' },
      { text: 'Do stretching/yoga routine', frequency: 'weekly' },
    ],
    productivity: [
      { text: 'Complete deep work session', frequency: 'daily' },
      { text: 'Review and plan weekly goals', frequency: 'weekly' },
      { text: 'Clear inbox to zero', frequency: 'daily' },
      { text: 'Learn new skill for 30 minutes', frequency: 'daily' },
      { text: 'Network with industry contacts', frequency: 'weekly' },
    ],
    health: [
      { text: 'Take all prescribed medications', frequency: 'daily' },
      { text: 'Meditate for 10 minutes', frequency: 'daily' },
      { text: 'Drink 8 glasses of water', frequency: 'daily' },
      { text: 'Schedule health checkups', frequency: 'monthly' },
      { text: 'Practice stress management techniques', frequency: 'weekly' },
    ],
    finance: [
      { text: 'Review daily spending', frequency: 'daily' },
      { text: 'Update budget spreadsheet', frequency: 'weekly' },
      { text: 'Research investment opportunities', frequency: 'weekly' },
      { text: 'Review financial goals', frequency: 'monthly' },
      { text: 'Save specific amount', frequency: 'monthly' },
    ],
  };

  useEffect(() => {
    // Generate suggestions when category changes
    if (formData.category && goalSuggestions[formData.category]) {
      setSuggestedGoals(goalSuggestions[formData.category]);
    } else {
      setSuggestedGoals([]);
    }
  }, [formData.category]);

  // Load AI suggestions when moving to step 2
  useEffect(() => {
    if (currentStep === 2 && formData.goal_text) {
      loadAiSuggestions();
    }
  }, [currentStep, formData.goal_text, formData.category]);

  const loadAiSuggestions = async () => {
    if (!formData.goal_text) return;
    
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
        setAiSuggestions(data.suggestions || []);
      }
    } catch (error) {
      console.error('Error loading AI suggestions:', error);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData.goal_text || !formData.motivation) {
      return;
    }

    setLoading(true);
    try {
      // First create the milestone
      const response = await fetch('/api/goals/milestones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal_text: formData.goal_text,
          motivation: formData.motivation,
          category: formData.category,
          milestone_type: formData.milestone_type,
          review_cadence: formData.milestone_type === 'identity' ? formData.review_cadence : 'none',
          target_date: formData.milestone_type === 'achievement' ? formData.target_date?.toISOString().split('T')[0] : null,
          child_goal_ids: formData.child_goal_ids,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create milestone');
      }

      const data = await response.json();
      const milestoneId = data.milestone.id;

      // Then create new goals if any
      if (formData.new_goals.length > 0) {
        for (const newGoal of formData.new_goals) {
          const goalResponse = await fetch('/api/goals', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              goal_text: newGoal.text,
              motivation: `Part of milestone: ${formData.goal_text}`,
              category: formData.category,
              frequency: newGoal.frequency,
              parent_goal_id: milestoneId,
            }),
          });

          if (goalResponse.ok) {
            const goalData = await goalResponse.json();
            // Connect the new goal to the milestone
            await fetch('/api/goals/connections', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                parent_goal_id: milestoneId,
                child_goal_id: goalData.goal.id,
                weight: 1.0 / (formData.new_goals.length + formData.child_goal_ids.length),
                contribution_type: 'both',
              }),
            });
          }
        }
      }
      
      // Reset form
      setFormData({
        goal_text: '',
        motivation: '',
        category: '',
        milestone_type: 'achievement',
        review_cadence: 'none',
        target_date: undefined,
        child_goal_ids: [],
        new_goals: [],
      });
      setCurrentStep(1);
      
      setOpen(false);
      onMilestoneCreated?.(data.milestone);
    } catch (error) {
      console.error('Error creating milestone:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    if (currentStep === 1 && formData.goal_text && formData.motivation) {
      setCurrentStep(2);
    }
  };

  const handleBack = () => {
    if (currentStep === 2) {
      setCurrentStep(1);
    }
  };

  const toggleSuggestedGoal = (goal: { text: string; frequency: string }) => {
    const exists = formData.new_goals.find(g => g.text === goal.text);
    if (exists) {
      setFormData(prev => ({
        ...prev,
        new_goals: prev.new_goals.filter(g => g.text !== goal.text),
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        new_goals: [...prev.new_goals, goal],
      }));
    }
  };

  const addCustomGoal = (text: string, frequency: string) => {
    if (text.trim()) {
      setFormData(prev => ({
        ...prev,
        new_goals: [...prev.new_goals, { text: text.trim(), frequency }],
      }));
    }
  };

  const milestoneExamples = [
    { icon: Trophy, text: "Complete an Ironman", category: "fitness" },
    { icon: Mountain, text: "Get 6-pack abs", category: "fitness" },
    { icon: Target, text: "Launch my startup", category: "productivity" },
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="lg" className="gap-2">
          <Trophy className="h-5 w-5" />
          Create Long-term Milestone
        </Button>
      </DialogTrigger>
      <DialogContent className={cn(
        "sm:max-w-[625px]",
        "sm:max-h-[90vh] max-h-[85vh]",
        "flex flex-col",
        "sm:rounded-lg rounded-t-xl rounded-b-none",
        "sm:bottom-auto bottom-0 sm:top-[50%] top-auto",
        "sm:translate-y-[-50%] translate-y-0"
      )}>
        <DialogHeader>
          <DialogTitle>Create a Long-term Milestone</DialogTitle>
          <DialogDescription>
            {currentStep === 1 
              ? "Set an ambitious goal that will take months to achieve."
              : "Add goals that will help you achieve this milestone."}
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
        
        {currentStep === 1 ? (
          <div className="grid gap-4 py-4">
          {/* Quick Examples */}
          <div className="grid grid-cols-1 gap-2">
            <Label className="text-xs text-muted-foreground">Quick examples:</Label>
            <div className="flex flex-wrap gap-2">
              {milestoneExamples.map((example, idx) => (
                <Button
                  key={idx}
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => {
                    setFormData(prev => ({
                      ...prev,
                      goal_text: example.text,
                      category: example.category as GoalCategory,
                    }));
                  }}
                >
                  <example.icon className="h-3 w-3 mr-1" />
                  {example.text}
                </Button>
              ))}
            </div>
          </div>

          {/* Milestone Type Selection */}
          <div className="grid gap-3">
            <Label>What type of milestone is this?</Label>
            <RadioGroup
              value={formData.milestone_type}
              onValueChange={(value) => setFormData(prev => ({ ...prev, milestone_type: value as MilestoneType }))}
            >
              <div className="grid grid-cols-2 gap-3">
                <Card className={cn(
                  "cursor-pointer transition-all",
                  formData.milestone_type === 'achievement' ? 'border-yellow-500 bg-yellow-50' : 'hover:bg-gray-50'
                )}>
                  <CardContent className="p-4" onClick={() => setFormData(prev => ({ ...prev, milestone_type: 'achievement' }))}>
                    <div className="flex items-start space-x-3">
                      <RadioGroupItem value="achievement" id="achievement" />
                      <div className="flex-1">
                        <Label htmlFor="achievement" className="cursor-pointer">
                          <div className="flex items-center gap-2 mb-1">
                            <Trophy className="w-4 h-4 text-yellow-600" />
                            <span className="font-semibold">Achievement</span>
                          </div>
                          <p className="text-xs text-gray-600">
                            One-time goal with a target date (e.g., "Run a marathon")
                          </p>
                        </Label>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                <Card className={cn(
                  "cursor-pointer transition-all",
                  formData.milestone_type === 'identity' ? 'border-purple-500 bg-purple-50' : 'hover:bg-gray-50'
                )}>
                  <CardContent className="p-4" onClick={() => setFormData(prev => ({ ...prev, milestone_type: 'identity' }))}>
                    <div className="flex items-start space-x-3">
                      <RadioGroupItem value="identity" id="identity" />
                      <div className="flex-1">
                        <Label htmlFor="identity" className="cursor-pointer">
                          <div className="flex items-center gap-2 mb-1">
                            <Heart className="w-4 h-4 text-purple-600" />
                            <span className="font-semibold">Identity</span>
                          </div>
                          <p className="text-xs text-gray-600">
                            Ongoing lifestyle goal (e.g., "Be a good parent")
                          </p>
                        </Label>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </RadioGroup>
          </div>

          {/* Goal Text */}
          <div className="grid gap-2">
            <Label htmlFor="goal_text">What's your milestone?</Label>
            <Input
              id="goal_text"
              placeholder={formData.milestone_type === 'identity' ? 
                "e.g., Be a good parent, Be financially responsible" : 
                "e.g., Run a marathon, Build a $10k/month business"}
              value={formData.goal_text}
              onChange={(e) => setFormData(prev => ({ ...prev, goal_text: e.target.value }))}
            />
          </div>

          {/* Motivation */}
          <div className="grid gap-2">
            <Label htmlFor="motivation">Why is this important to you?</Label>
            <Textarea
              id="motivation"
              placeholder="What will achieving this mean for your life?"
              className="min-h-[80px]"
              value={formData.motivation}
              onChange={(e) => setFormData(prev => ({ ...prev, motivation: e.target.value }))}
            />
          </div>

          {/* Category and Target Date/Review Cadence */}
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="category">Category</Label>
              <Select
                value={formData.category}
                onValueChange={(value) => setFormData(prev => ({ ...prev, category: value as GoalCategory }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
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
                      {formData.target_date ? format(formData.target_date, "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={formData.target_date}
                      onSelect={(date) => setFormData(prev => ({ ...prev, target_date: date }))}
                      initialFocus
                      disabled={(date) => date < new Date()}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            ) : (
              <div className="grid gap-2">
                <Label htmlFor="review_cadence">Review Frequency</Label>
                <Select
                  value={formData.review_cadence}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, review_cadence: value as ReviewCadence }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="How often to review?" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekly">Weekly Reflection</SelectItem>
                    <SelectItem value="monthly">Monthly Reflection</SelectItem>
                    <SelectItem value="quarterly">Quarterly Reflection</SelectItem>
                    <SelectItem value="none">No scheduled reviews</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          </div>
        ) : (
          <ScrollArea className="max-h-[60vh] px-1">
            <div className="grid gap-4 py-4">
              {/* AI Suggestions Section */}
              {loadingSuggestions ? (
                <div className="text-center py-6">
                  <Sparkles className="w-8 h-8 mx-auto mb-2 text-primary animate-pulse" />
                  <p className="text-sm text-gray-600">Generating personalized suggestions...</p>
                </div>
              ) : (
                aiSuggestions.length > 0 && (
                  <div className="grid gap-3">
                    <Label className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-primary" />
                      AI-Powered Suggestions
                    </Label>
                    <div className="grid gap-2">
                      {aiSuggestions.map((suggestion, idx) => (
                        <Card
                          key={`ai-${idx}`}
                          className={cn(
                            "cursor-pointer transition-all",
                            formData.new_goals.find(g => g.text === suggestion.text)
                              ? "border-primary bg-primary/5"
                              : "hover:bg-gray-50 hover:border-gray-300"
                          )}
                          onClick={() => toggleSuggestedGoal(suggestion)}
                        >
                          <CardContent className="p-3">
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <p className="text-sm font-medium">{suggestion.text}</p>
                                <div className="flex gap-2 mt-1">
                                  <Badge variant="outline" className="text-xs">
                                    {suggestion.frequency}
                                  </Badge>
                                  {suggestion.isAI && (
                                    <Badge variant="secondary" className="text-xs">
                                      <Sparkles className="w-3 h-3 mr-1" />
                                      AI
                                    </Badge>
                                  )}
                                  {suggestion.isStatic && (
                                    <Badge variant="outline" className="text-xs">
                                      Popular
                                    </Badge>
                                  )}
                                </div>
                                {suggestion.rationale && (
                                  <p className="text-xs text-gray-500 mt-1">{suggestion.rationale}</p>
                                )}
                              </div>
                              <div className="ml-2">
                                {formData.new_goals.find(g => g.text === suggestion.text) ? (
                                  <div className="w-5 h-5 bg-primary rounded-full flex items-center justify-center">
                                    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                    </svg>
                                  </div>
                                ) : (
                                  <div className="w-5 h-5 border-2 border-gray-300 rounded-full" />
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )
              )}

              {/* Static Suggestions */}
              {suggestedGoals.length > 0 && (
                <div className="grid gap-3">
                  <Label>Popular Goals for {formData.category || 'this category'}</Label>
                  <div className="grid gap-2">
                    {suggestedGoals.map((goal, idx) => (
                      <Card 
                        key={`static-${idx}`}
                        className={cn(
                          "cursor-pointer transition-all",
                          formData.new_goals.find(g => g.text === goal.text)
                            ? "border-primary bg-primary/5"
                            : "hover:bg-gray-50 hover:border-gray-300"
                        )}
                        onClick={() => toggleSuggestedGoal(goal)}
                      >
                        <CardContent className="p-3">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <p className="text-sm font-medium">{goal.text}</p>
                              <Badge variant="outline" className="text-xs mt-1">
                                {goal.frequency}
                              </Badge>
                            </div>
                            <div className="ml-2">
                              {formData.new_goals.find(g => g.text === goal.text) ? (
                                <div className="w-5 h-5 bg-primary rounded-full flex items-center justify-center">
                                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                  </svg>
                                </div>
                              ) : (
                                <div className="w-5 h-5 border-2 border-gray-300 rounded-full" />
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
              {/* Simplified Goal Creation */}
              {!simplifiedGoalForm.showForm ? (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setSimplifiedGoalForm(prev => ({ ...prev, showForm: true }))}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Custom Goal
                </Button>
              ) : (
                <Card className="border-primary">
                  <CardContent className="p-4">
                    <Label className="text-sm font-medium mb-3 block">Create a custom goal</Label>
                    <div className="grid gap-3">
                      <Input
                        placeholder="What's the goal? (e.g., Exercise for 30 minutes)"
                        value={simplifiedGoalForm.text}
                        onChange={(e) => setSimplifiedGoalForm(prev => ({ ...prev, text: e.target.value }))}
                        autoFocus
                        onKeyPress={(e) => {
                          if (e.key === 'Enter' && simplifiedGoalForm.text.trim()) {
                            addCustomGoal(simplifiedGoalForm.text, simplifiedGoalForm.frequency);
                            setSimplifiedGoalForm({ text: '', frequency: 'weekly', showForm: false });
                          }
                        }}
                      />
                      <div className="flex gap-2">
                        <Select
                          value={simplifiedGoalForm.frequency}
                          onValueChange={(value) => setSimplifiedGoalForm(prev => ({ ...prev, frequency: value }))}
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
                            if (simplifiedGoalForm.text.trim()) {
                              addCustomGoal(simplifiedGoalForm.text, simplifiedGoalForm.frequency);
                              setSimplifiedGoalForm({ text: '', frequency: 'weekly', showForm: false });
                            }
                          }}
                          disabled={!simplifiedGoalForm.text.trim()}
                        >
                          Add
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setSimplifiedGoalForm({ text: '', frequency: 'weekly', showForm: false })}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Selected Goals Summary */}
              {formData.new_goals.length > 0 && (
                <div className="grid gap-2">
                  <Label className="flex items-center justify-between">
                    <span>Selected Goals</span>
                    <Badge>{formData.new_goals.length}</Badge>
                  </Label>
                  <Card>
                    <CardContent className="p-3">
                      <div className="space-y-2">
                        {formData.new_goals.map((goal, idx) => (
                          <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                            <span className="text-sm">{goal.text}</span>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">
                                {goal.frequency}
                              </Badge>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => {
                                  setFormData(prev => ({
                                    ...prev,
                                    new_goals: prev.new_goals.filter((_, i) => i !== idx)
                                  }));
                                }}
                              >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Link Existing Goals */}
              {existingGoals.filter(g => g.goal_level !== 'milestone').length > 0 && (
                <div className="grid gap-2">
                  <Label>Or link existing goals</Label>
                  <Select
                    onValueChange={(goalId) => {
                      const goal = existingGoals.find(g => g.id === goalId);
                      if (goal && !formData.child_goal_ids.includes(goal.id)) {
                        setFormData(prev => ({
                          ...prev,
                          child_goal_ids: [...prev.child_goal_ids, goal.id],
                          new_goals: [...prev.new_goals, { text: goal.goal_text, frequency: goal.frequency }]
                        }));
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a goal to link" />
                    </SelectTrigger>
                    <SelectContent>
                      {existingGoals
                        .filter(g => g.goal_level !== 'milestone' && !formData.child_goal_ids.includes(g.id))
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
          </ScrollArea>
        )}

        <DialogFooter className={cn(
          "flex justify-between",
          "sm:flex-row flex-col-reverse gap-2"
        )}>
          {currentStep === 2 && (
            <Button
              variant="outline"
              onClick={handleBack}
              disabled={loading}
              className="sm:w-auto w-full"
            >
              <ChevronLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          )}
          <div className={cn(
            "flex gap-2",
            "sm:ml-auto sm:flex-row flex-col-reverse w-full sm:w-auto"
          )}>
            {currentStep === 1 ? (
              <Button
                onClick={handleNext}
                disabled={!formData.goal_text || !formData.motivation}
                className="w-full sm:w-auto"
              >
                Next: Add Goals
                <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={handleSubmit}
                  disabled={loading || !formData.goal_text || !formData.motivation}
                  className="w-full sm:w-auto"
                >
                  {loading ? 'Creating...' : 'Skip & Create'}
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={loading || !formData.goal_text || !formData.motivation || (formData.child_goal_ids.length === 0 && formData.new_goals.length === 0)}
                  className="w-full sm:w-auto"
                >
                  {loading ? 'Creating...' : `Create with ${formData.child_goal_ids.length + formData.new_goals.length} Goals`}
                </Button>
              </>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}