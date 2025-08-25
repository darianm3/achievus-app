'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Goal } from '@/types/goal';
import { Calendar, Clock, Target, ChevronRight, Loader2, Bot, AlertCircle, Plus, X, Star, RotateCw } from 'lucide-react';
import { format } from 'date-fns';
import { Alert, AlertDescription } from '@/components/ui/alert';
import Link from 'next/link';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClient } from '@/lib/supabase/client';
import { User } from '@supabase/supabase-js';
import { MilestoneImpactSummary } from '@/components/milestones/milestone-impact-summary';
import { NotificationPermission } from '@/components/notifications/notification-permission';

interface PlannedGoal {
  id: string;
  goal_text: string;
  category: string | null;
  frequency: string | null;
  target_value: number | null;
  target_unit: string | null;
  motivation: string;
  is_focused?: boolean;
  is_special?: boolean;
}

export default function PlanningPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [recurringGoals, setRecurringGoals] = useState<Goal[]>([]);
  const [oneTimeGoals, setOneTimeGoals] = useState<Goal[]>([]);
  const [focusedGoalIds, setFocusedGoalIds] = useState<Set<string>>(new Set());
  const [specialGoals, setSpecialGoals] = useState<string[]>(['']);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [aiMotivation, setAiMotivation] = useState('');
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [reminderTime, setReminderTime] = useState('20:00'); // Default 8 PM
  const [commitmentNote, setCommitmentNote] = useState('');
  const [todaysCheckinComplete, setTodaysCheckinComplete] = useState(false);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const today = new Date();
  const supabase = createClient();

  useEffect(() => {
    checkUser();
    fetchGoals();
    checkTodaysCheckin();
  }, []);

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/login');
    } else {
      setUser(user);
    }
  };

  const fetchGoals = async () => {
    try {
      const response = await fetch('/api/goals');
      if (!response.ok) {
        if (response.status === 401) {
          router.push('/login');
          return;
        }
        throw new Error('Failed to fetch goals');
      }
      const data = await response.json();
      const activeGoals = data.goals.filter((goal: Goal) => goal.status === 'active');
      
      // Separate recurring and one-time goals
      const recurring = activeGoals.filter((goal: Goal) => 
        goal.frequency === 'daily' || goal.frequency === 'weekly'
      );
      const oneTime = activeGoals.filter((goal: Goal) => 
        goal.frequency === 'one-time' || !goal.frequency
      );
      
      setRecurringGoals(recurring);
      setOneTimeGoals(oneTime);
      
      // Pre-select all recurring goals as they should always be there
      setFocusedGoalIds(new Set(recurring.map((g: Goal) => g.id)));
    } catch (error) {
      console.error('Error fetching goals:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const checkTodaysCheckin = async () => {
    try {
      const response = await fetch(`/api/planning?date=${format(today, 'yyyy-MM-dd')}`);
      if (response.ok) {
        const data = await response.json();
        if (data.checkin?.goals_planned && data.checkin?.goals_completed) {
          setTodaysCheckinComplete(true);
        }
      }
    } catch (error) {
      console.error('Error checking today\'s check-in:', error);
    }
  };

  const toggleFocusedGoal = (goalId: string) => {
    const newSelection = new Set(focusedGoalIds);
    if (newSelection.has(goalId)) {
      newSelection.delete(goalId);
    } else {
      newSelection.add(goalId);
    }
    setFocusedGoalIds(newSelection);
  };

  const addSpecialGoal = () => {
    setSpecialGoals([...specialGoals, '']);
  };

  const updateSpecialGoal = (index: number, value: string) => {
    const updated = [...specialGoals];
    updated[index] = value;
    setSpecialGoals(updated);
  };

  const removeSpecialGoal = (index: number) => {
    setSpecialGoals(specialGoals.filter((_, i) => i !== index));
  };

  const getAIMotivation = async () => {
    if (focusedGoalIds.size === 0 && specialGoals.filter(g => g.trim()).length === 0) return;
    
    setIsLoadingAI(true);
    try {
      const allGoals = [...recurringGoals, ...oneTimeGoals];
      const focusedGoalTexts = allGoals
        .filter(g => focusedGoalIds.has(g.id))
        .map(g => g.goal_text);
      const specialGoalTexts = specialGoals.filter(g => g.trim());
      const allGoalTexts = [...focusedGoalTexts, ...specialGoalTexts].join(', ');
      
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `I'm planning to work on these goals tomorrow: ${allGoalTexts}. Give me a brief motivational message for my evening planning commitment. Be encouraging but realistic. Keep it to 2-3 sentences max.`
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setAiMotivation(data.message);
      }
    } catch (error) {
      console.error('Error getting AI motivation:', error);
    } finally {
      setIsLoadingAI(false);
    }
  };

  const savePlanningSession = async () => {
    setIsSaving(true);
    try {
      const allGoals = [...recurringGoals, ...oneTimeGoals];
      
      // Include all recurring goals (marked as focused or not)
      const recurringPlanned: PlannedGoal[] = recurringGoals.map(goal => ({
        id: goal.id,
        goal_text: goal.goal_text,
        category: goal.category,
        frequency: goal.frequency,
        target_value: goal.target_value,
        target_unit: goal.target_unit,
        motivation: goal.motivation,
        is_focused: focusedGoalIds.has(goal.id)
      }));
      
      // Include selected one-time goals
      const oneTimePlanned: PlannedGoal[] = oneTimeGoals
        .filter(goal => focusedGoalIds.has(goal.id))
        .map(goal => ({
          id: goal.id,
          goal_text: goal.goal_text,
          category: goal.category,
          frequency: goal.frequency,
          target_value: goal.target_value,
          target_unit: goal.target_unit,
          motivation: goal.motivation,
          is_focused: true
        }));
      
      // Add special goals for tomorrow
      const specialPlanned: PlannedGoal[] = specialGoals
        .filter(text => text.trim())
        .map((text, index) => ({
          id: `special-${Date.now()}-${index}`,
          goal_text: text,
          category: null,
          frequency: 'one-time',
          target_value: null,
          target_unit: null,
          motivation: 'Special goal for tomorrow',
          is_special: true,
          is_focused: true
        }));
      
      const plannedGoals = [...recurringPlanned, ...oneTimePlanned, ...specialPlanned];

      const response = await fetch('/api/planning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: format(tomorrow, 'yyyy-MM-dd'),
          goals_planned: plannedGoals,
          commitment_note: commitmentNote,
          ai_motivation: aiMotivation,
          reminder_time: reminderTime
        }),
      });

      if (response.ok) {
        router.push('/');
      } else {
        throw new Error('Failed to save planning session');
      }
    } catch (error) {
      console.error('Error saving planning session:', error);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto py-6 flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-4 lg:py-6 max-w-4xl">
        <div className="mb-6">
          <h1 className="text-2xl lg:text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Evening Planning
          </h1>
          <p className="text-sm lg:text-base text-gray-600 mt-1">
            Let's plan tomorrow's goals together. What will you commit to?
          </p>
        </div>

        {!todaysCheckinComplete && (
          <Alert className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>Tip:</strong> You haven't completed today's check-in yet.{' '}
              <Link href="/checkin" className="underline font-medium">
                Complete your check-in first
              </Link>{' '}
              to learn from today before planning tomorrow.
            </AlertDescription>
          </Alert>
        )}

        {/* Notification Permission Banner */}
        {user && <NotificationPermission userId={user.id} />}

      {/* Recurring Goals Section */}
      {recurringGoals.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <RotateCw className="w-5 h-5" />
              Your Daily & Weekly Goals
            </CardTitle>
            <CardDescription>
              These recurring goals will automatically appear tomorrow. Mark the ones you want to focus on.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recurringGoals.map((goal) => (
                <div
                  key={goal.id}
                  className={`flex items-start space-x-3 p-4 rounded-lg border transition-colors ${
                    focusedGoalIds.has(goal.id) 
                      ? 'bg-yellow-50 border-yellow-300' 
                      : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <Checkbox
                    id={goal.id}
                    checked={focusedGoalIds.has(goal.id)}
                    onCheckedChange={() => toggleFocusedGoal(goal.id)}
                    className="mt-1"
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <Label 
                        htmlFor={goal.id}
                        className="text-base font-medium cursor-pointer"
                      >
                        {goal.goal_text}
                      </Label>
                      {focusedGoalIds.has(goal.id) && (
                        <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-1 mr-3">
                        <Clock className="w-3 h-3" />
                        {goal.frequency}
                      </span>
                      {goal.target_value && (
                        <span className="inline-flex items-center gap-1">
                          <Target className="w-3 h-3" />
                          {goal.target_value} {goal.target_unit}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* One-Time Goals Section */}
      {oneTimeGoals.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5" />
              One-Time Goals
            </CardTitle>
            <CardDescription>
              Select any one-time goals you want to work on tomorrow
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {oneTimeGoals.map((goal) => (
                <div
                  key={goal.id}
                  className={`flex items-start space-x-3 p-4 rounded-lg border transition-colors ${
                    focusedGoalIds.has(goal.id) 
                      ? 'bg-primary/5 border-primary' 
                      : 'hover:bg-muted/50'
                  }`}
                >
                  <Checkbox
                    id={goal.id}
                    checked={focusedGoalIds.has(goal.id)}
                    onCheckedChange={() => toggleFocusedGoal(goal.id)}
                    className="mt-1"
                  />
                  <div className="flex-1 space-y-1">
                    <Label 
                      htmlFor={goal.id}
                      className="text-base font-medium cursor-pointer"
                    >
                      {goal.goal_text}
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      {goal.motivation}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Special Goals for Tomorrow */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="w-5 h-5" />
            Add Special Goals for Tomorrow
          </CardTitle>
          <CardDescription>
            Add any special tasks or goals specific to tomorrow
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {specialGoals.map((goal, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  placeholder="e.g., Call mom, Finish project proposal, Buy groceries"
                  value={goal}
                  onChange={(e) => updateSpecialGoal(index, e.target.value)}
                  className="flex-1"
                />
                {specialGoals.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeSpecialGoal(index)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            <Button
              variant="outline"
              onClick={addSpecialGoal}
              className="w-full"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Another Special Goal
            </Button>
          </div>
        </CardContent>
      </Card>

      {(recurringGoals.length === 0 && oneTimeGoals.length === 0) && (
        <Card className="mb-6">
          <CardContent className="text-center py-8">
            <p className="text-muted-foreground mb-4">
              You don't have any active goals yet.
            </p>
            <Button onClick={() => router.push('/goals')}>
              Create Your First Goal
            </Button>
          </CardContent>
        </Card>
      )}

      {(focusedGoalIds.size > 0 || specialGoals.some(g => g.trim())) && (
        <>
          {/* Milestone Impact Summary */}
          <MilestoneImpactSummary 
            selectedGoalIds={Array.from(focusedGoalIds)}
            showMotivation={true}
          />
          
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Your Commitment</CardTitle>
              <CardDescription>
                Add a note about your commitment to these goals
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="commitment">
                  What will help you succeed tomorrow?
                </Label>
                <Textarea
                  id="commitment"
                  placeholder="e.g., I'll prepare my gym bag tonight, set my alarm 30 minutes earlier..."
                  value={commitmentNote}
                  onChange={(e) => setCommitmentNote(e.target.value)}
                  className="mt-2"
                  rows={3}
                />
              </div>

              <div>
                <Label htmlFor="reminder">
                  When should we remind you tomorrow evening?
                </Label>
                <Select value={reminderTime} onValueChange={setReminderTime}>
                  <SelectTrigger id="reminder" className="mt-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="18:00">6:00 PM</SelectItem>
                    <SelectItem value="18:30">6:30 PM</SelectItem>
                    <SelectItem value="19:00">7:00 PM</SelectItem>
                    <SelectItem value="19:30">7:30 PM</SelectItem>
                    <SelectItem value="20:00">8:00 PM</SelectItem>
                    <SelectItem value="20:30">8:30 PM</SelectItem>
                    <SelectItem value="21:00">9:00 PM</SelectItem>
                    <SelectItem value="21:30">9:30 PM</SelectItem>
                    <SelectItem value="22:00">10:00 PM</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="pt-4">
                <Button
                  onClick={getAIMotivation}
                  disabled={isLoadingAI}
                  variant="outline"
                  className="w-full"
                >
                  {isLoadingAI ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Getting AI Motivation...
                    </>
                  ) : (
                    <>
                      <Bot className="w-4 h-4 mr-2" />
                      Get AI Motivation
                    </>
                  )}
                </Button>
              </div>

              {aiMotivation && (
                <Card className="bg-primary/5 border-primary/20">
                  <CardContent className="pt-6">
                    <div className="flex gap-3">
                      <Bot className="w-5 h-5 text-primary mt-1" />
                      <p className="text-sm leading-relaxed">{aiMotivation}</p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button
              onClick={savePlanningSession}
              disabled={isSaving}
              className="flex-1"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <span className="hidden sm:inline">Commit to Tomorrow's Goals</span>
                  <span className="sm:hidden">Commit Goals</span>
                  <ChevronRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}