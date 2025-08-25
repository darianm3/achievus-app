'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { GoalTracker, GoalType } from './goal-tracker';
import { QuickAddGoals } from './quick-add-goals';
import { Target, Calendar, Clock, TrendingUp, Award, Plus, Info, Star } from 'lucide-react';
import { format, addDays } from 'date-fns';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface PlannedGoal {
  id: string;
  goal_text: string;
  goal_type: GoalType;
  category: string | null;
  frequency: string | null;
  target_value: number | null;
  target_unit: string | null;
  motivation: string;
  is_focused?: boolean;
  is_special?: boolean;
}

interface GoalProgress {
  [goalId: string]: number;
}

interface TodaysGoalsProps {
  userId?: string;
  refreshTrigger?: number;
}

export function TodaysGoals({ userId, refreshTrigger }: TodaysGoalsProps) {
  const [todaysGoals, setTodaysGoals] = useState<PlannedGoal[]>([]);
  const [tomorrowsGoals, setTomorrowsGoals] = useState<PlannedGoal[]>([]);
  const [goalProgress, setGoalProgress] = useState<GoalProgress>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [personalityLevel, setPersonalityLevel] = useState(5);
  const today = format(new Date(), 'yyyy-MM-dd');
  const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  
  // Debounce timer ref
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetchPlanning();
    fetchUserSettings();
  }, [refreshTrigger]);

  const fetchUserSettings = async () => {
    if (!userId) return;
    try {
      const response = await fetch('/api/user/settings');
      if (response.ok) {
        const data = await response.json();
        if (data.personality_level) {
          setPersonalityLevel(data.personality_level);
        }
      }
    } catch (error) {
      console.error('Error fetching user settings:', error);
    }
  };

  const determineGoalType = (goal: any): GoalType => {
    // If goal_type is already set, use it
    if (goal.goal_type) return goal.goal_type as GoalType;
    
    // Otherwise, try to infer from goal text
    const text = goal.goal_text.toLowerCase();
    
    // Minimize keywords
    if (text.includes('avoid') || text.includes('limit') || text.includes('reduce') || 
        text.includes('less') || text.includes('stop') || text.includes('quit') ||
        text.includes('no ') || text.includes("don't") || text.includes('minimize')) {
      return 'minimize';
    }
    
    // Maximize keywords with targets
    if (goal.target_value && (
        text.includes('drink') || text.includes('complete') || text.includes('achieve') ||
        text.includes('reach') || text.includes('hit') || text.includes('do ') ||
        text.includes('minutes') || text.includes('hours') || text.includes('glasses'))) {
      return 'maximize';
    }
    
    // Default to binary for simple yes/no goals
    return 'binary';
  };

  const fetchPlanning = async () => {
    try {
      // Always try to auto-populate/sync recurring goals first
      await autoPopulateRecurringGoals();
      
      // Then fetch the updated planning (which now includes all recurring goals)
      const todayResponse = await fetch(`/api/planning?date=${today}`);
      if (todayResponse.ok) {
        const todayData = await todayResponse.json();
        if (todayData.checkin?.goals_planned && todayData.checkin.goals_planned.length > 0) {
          const goalsWithTypes = todayData.checkin.goals_planned.map((goal: any) => ({
            ...goal,
            goal_type: determineGoalType(goal)
          }));
          setTodaysGoals(goalsWithTypes);
          
          // Initialize progress from saved data or defaults
          if (todayData.checkin.goals_progress) {
            setGoalProgress(todayData.checkin.goals_progress);
          } else {
            const initialProgress: GoalProgress = {};
            goalsWithTypes.forEach((goal: PlannedGoal) => {
              initialProgress[goal.id] = 0;
            });
            setGoalProgress(initialProgress);
          }
        }
      }

      // Fetch tomorrow's goals (if already planned)
      const tomorrowResponse = await fetch(`/api/planning?date=${tomorrow}`);
      if (tomorrowResponse.ok) {
        const tomorrowData = await tomorrowResponse.json();
        if (tomorrowData.checkin?.goals_planned) {
          const goalsWithTypes = tomorrowData.checkin.goals_planned.map((goal: any) => ({
            ...goal,
            goal_type: determineGoalType(goal)
          }));
          setTomorrowsGoals(goalsWithTypes);
        }
      }
    } catch (error) {
      console.error('Error fetching planning:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const autoPopulateRecurringGoals = async () => {
    try {
      const response = await fetch('/api/planning/auto-populate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today })
      });

      // Auto-populate will ensure all recurring goals are present
      // It preserves any focused/special status from previous planning
    } catch (error) {
      console.error('Error auto-populating goals:', error);
    }
  };

  // Debounced save function
  const saveProgressToBackend = useCallback(async (newProgress: GoalProgress) => {
    setIsSaving(true);
    try {
      const response = await fetch('/api/planning/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: today,
          allProgress: newProgress
        })
      });
      
      if (!response.ok) {
        const error = await response.json();
        console.error('Error saving progress:', error);
      }
    } catch (error) {
      console.error('Error saving progress:', error);
    } finally {
      setIsSaving(false);
    }
  }, [today]);

  const handleValueChange = (goalId: string, value: number) => {
    const newProgress = { ...goalProgress, [goalId]: value };
    setGoalProgress(newProgress);
    
    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    
    // Set new timeout for debounced save (500ms delay)
    saveTimeoutRef.current = setTimeout(() => {
      saveProgressToBackend(newProgress);
    }, 500);
  };
  
  // Clean up timeout on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  const calculateCompletionStats = () => {
    let completed = 0;
    let total = todaysGoals.length;
    
    todaysGoals.forEach(goal => {
      const progress = goalProgress[goal.id] || 0;
      
      if (goal.goal_type === 'binary' && progress > 0) {
        completed++;
      } else if (goal.goal_type === 'maximize' && goal.target_value) {
        if (progress >= goal.target_value) completed++;
      } else if (goal.goal_type === 'minimize' && goal.target_value !== null) {
        if (progress <= goal.target_value) completed++;
      }
    });
    
    return { completed, total, percentage: total > 0 ? Math.round((completed / total) * 100) : 0 };
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse space-y-3">
            <div className="h-4 bg-gray-200 rounded w-1/4"></div>
            <div className="h-3 bg-gray-200 rounded w-3/4"></div>
            <div className="h-3 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (showQuickAdd) {
    return (
      <QuickAddGoals
        onSave={() => {
          setShowQuickAdd(false);
          fetchPlanning();
        }}
        onCancel={() => setShowQuickAdd(false)}
      />
    );
  }

  if (todaysGoals.length === 0 && tomorrowsGoals.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Your Goals
          </CardTitle>
          <CardDescription>
            No goals planned yet. You can quickly add goals for today or plan for tomorrow.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button 
            onClick={() => setShowQuickAdd(true)}
            className="w-full"
            variant="default"
          >
            <Plus className="w-4 h-4 mr-2" />
            Quick Add Goals for Today
          </Button>
          <Link href="/planning" className="block">
            <Button className="w-full" variant="outline">
              Plan Tomorrow's Goals
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const stats = calculateCompletionStats();

  return (
    <div className="space-y-4">
      {/* Quick Add Mode */}
      {showQuickAdd && (
        <QuickAddGoals
          onSave={() => {
            setShowQuickAdd(false);
            fetchPlanning();
          }}
          onCancel={() => setShowQuickAdd(false)}
        />
      )}


      {/* Today's Goals */}
      {!showQuickAdd && todaysGoals.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5" />
                Today's Goals
              </div>
              <div className="flex items-center gap-3">
                {isSaving && (
                  <span className="text-xs text-muted-foreground">Saving...</span>
                )}
                <div className="text-sm font-normal text-muted-foreground">
                  {stats.completed}/{stats.total} on track
                </div>
              </div>
            </CardTitle>
            <CardDescription className="flex items-center justify-between">
              <span>Track your progress throughout the day</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowQuickAdd(true)}
              >
                <Plus className="w-4 h-4 mr-1" />
                Add More
              </Button>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {/* Show focused goals first */}
              {todaysGoals
                .sort((a, b) => {
                  // Special goals first, then focused, then others
                  if (a.is_special && !b.is_special) return -1;
                  if (!a.is_special && b.is_special) return 1;
                  if (a.is_focused && !b.is_focused) return -1;
                  if (!a.is_focused && b.is_focused) return 1;
                  return 0;
                })
                .map((goal) => (
                  <div key={goal.id} className="relative">
                    {goal.is_focused && (
                      <div className="absolute -left-2 top-1/2 -translate-y-1/2">
                        <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                      </div>
                    )}
                    <div className={goal.is_focused ? 'ml-4' : ''}>
                      <GoalTracker
                        goal={goal}
                        currentValue={goalProgress[goal.id] || 0}
                        onValueChange={handleValueChange}
                        personalityLevel={personalityLevel}
                      />
                    </div>
                  </div>
                ))}
            </div>
            
            {stats.percentage === 100 && (
              <div className="mt-4 p-4 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg">
                <div className="flex items-center gap-2 text-green-800">
                  <Award className="w-5 h-5" />
                  <span className="font-medium">Perfect Day!</span>
                </div>
                <p className="text-sm text-green-700 mt-1">
                  You've achieved all your goals for today. Keep up the amazing work!
                </p>
              </div>
            )}
            
            <div className="mt-6 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="text-2xl font-bold">{stats.percentage}%</div>
                <div className="text-sm text-muted-foreground">Complete</div>
              </div>
              <Link href="/checkin">
                <Button>
                  Evening Check-in →
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tomorrow's Goals (if planned) */}
      {tomorrowsGoals.length > 0 && (
        <Card className="border-blue-200 bg-blue-50/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="w-4 h-4" />
              Tomorrow's Plan
            </CardTitle>
            <CardDescription className="text-xs">
              Goals you've committed to for tomorrow
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {tomorrowsGoals.slice(0, 3).map((goal) => (
                <div key={goal.id} className="flex items-center gap-2 text-sm">
                  {goal.goal_type === 'minimize' && (
                    <span className="text-orange-500">↓</span>
                  )}
                  {goal.goal_type === 'maximize' && (
                    <span className="text-blue-500">↑</span>
                  )}
                  {goal.goal_type === 'binary' && (
                    <span className="text-gray-500">✓</span>
                  )}
                  <span className="text-muted-foreground">{goal.goal_text}</span>
                </div>
              ))}
              {tomorrowsGoals.length > 3 && (
                <div className="text-xs text-muted-foreground">
                  +{tomorrowsGoals.length - 3} more goals
                </div>
              )}
            </div>
            <Link href="/planning">
              <Button variant="outline" size="sm" className="w-full mt-3">
                Review Planning
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}