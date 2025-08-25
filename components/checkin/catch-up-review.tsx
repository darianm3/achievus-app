'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Calendar, AlertTriangle, Check, X, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { Checkbox } from '@/components/ui/checkbox';

interface MissedGoal {
  id: string;
  goal_text: string;
  category: string | null;
  frequency: string | null;
  target_value: number | null;
  target_unit: string | null;
  goal_direction: string | null;
}

interface MissedDay {
  date: string;
  dayName: string;
  hasPartialData: boolean;
  applicableGoals: MissedGoal[];
}

interface GoalCompletion {
  [goalId: string]: {
    completed: boolean;
    value?: number;
  };
}

interface CatchUpReviewProps {
  onComplete: () => void;
  onSkip?: () => void;
}

export function CatchUpReview({ onComplete, onSkip }: CatchUpReviewProps) {
  const [missedDays, setMissedDays] = useState<MissedDay[]>([]);
  const [currentDayIndex, setCurrentDayIndex] = useState(0);
  const [completions, setCompletions] = useState<{ [date: string]: GoalCompletion }>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [excuses, setExcuses] = useState<{ [date: string]: string }>({});

  useEffect(() => {
    fetchMissedDays();
  }, []);

  const fetchMissedDays = async () => {
    try {
      const response = await fetch('/api/checkin/missed-days');
      if (response.ok) {
        const data = await response.json();
        setMissedDays(data.missedDays);
        
        // Initialize completions for all missed days
        const initialCompletions: { [date: string]: GoalCompletion } = {};
        data.missedDays.forEach((day: MissedDay) => {
          initialCompletions[day.date] = {};
          day.applicableGoals.forEach((goal: MissedGoal) => {
            initialCompletions[day.date][goal.id] = {
              completed: false,
              value: 0
            };
          });
        });
        setCompletions(initialCompletions);
      }
    } catch (error) {
      console.error('Error fetching missed days:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const currentDay = missedDays[currentDayIndex];
  const isLastDay = currentDayIndex === missedDays.length - 1;
  const isFirstDay = currentDayIndex === 0;

  const handleGoalToggle = (goalId: string, completed: boolean) => {
    setCompletions(prev => ({
      ...prev,
      [currentDay.date]: {
        ...prev[currentDay.date],
        [goalId]: {
          ...prev[currentDay.date][goalId],
          completed
        }
      }
    }));
  };

  const handleGoalValue = (goalId: string, value: number) => {
    setCompletions(prev => ({
      ...prev,
      [currentDay.date]: {
        ...prev[currentDay.date],
        [goalId]: {
          ...prev[currentDay.date][goalId],
          value
        }
      }
    }));
  };

  const handleExcuseChange = (date: string, excuse: string) => {
    setExcuses(prev => ({
      ...prev,
      [date]: excuse
    }));
  };

  const moveToNextDay = () => {
    if (!isLastDay) {
      setCurrentDayIndex(currentDayIndex + 1);
    }
  };

  const moveToPreviousDay = () => {
    if (!isFirstDay) {
      setCurrentDayIndex(currentDayIndex - 1);
    }
  };

  const handleSubmitAll = async () => {
    setIsSaving(true);
    try {
      // Submit check-ins for all missed days
      for (const day of missedDays) {
        const dayCompletions = completions[day.date];
        const goals_completed = Object.entries(dayCompletions).map(([goalId, data]) => {
          const goal = day.applicableGoals.find(g => g.id === goalId);
          return {
            id: goalId,
            goal_text: goal?.goal_text,
            completed: data.completed,
            value: data.value || 0,
            target_value: goal?.target_value,
            target_unit: goal?.target_unit
          };
        });

        await fetch('/api/checkin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: day.date,
            goals_completed,
            excuse_given: excuses[day.date] || null,
            is_catchup: true
          })
        });
      }

      onComplete();
    } catch (error) {
      console.error('Error submitting catch-up:', error);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (missedDays.length === 0) {
    return null;
  }

  return (
    <Card className="border-orange-200 bg-orange-50/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-orange-600" />
          Catch Up on Missed Days
        </CardTitle>
        <CardDescription>
          You have {missedDays.length} day{missedDays.length > 1 ? 's' : ''} to review. 
          Let's quickly confirm what actually happened.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {currentDay && (
          <div className="space-y-4">
            {/* Day Navigation */}
            <div className="flex items-center justify-between p-4 bg-white rounded-lg border">
              <Button
                variant="ghost"
                size="sm"
                onClick={moveToPreviousDay}
                disabled={isFirstDay}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              
              <div className="text-center">
                <div className="text-lg font-semibold">
                  {currentDay.dayName}, {format(parseISO(currentDay.date), 'MMMM d, yyyy')}
                </div>
                <div className="text-sm text-muted-foreground">
                  Day {currentDayIndex + 1} of {missedDays.length}
                </div>
              </div>
              
              <Button
                variant="ghost"
                size="sm"
                onClick={moveToNextDay}
                disabled={isLastDay}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>

            {/* Goals for this day */}
            <div className="space-y-3">
              <Label>What did you actually do on {currentDay.dayName}?</Label>
              {currentDay.applicableGoals.map((goal) => {
                const completion = completions[currentDay.date]?.[goal.id];
                const isMinimize = goal.goal_direction === 'minimize';
                
                return (
                  <div key={goal.id} className="p-3 bg-white rounded-lg border space-y-2">
                    <div className="flex items-start gap-3">
                      <Checkbox
                        checked={completion?.completed || false}
                        onCheckedChange={(checked) => 
                          handleGoalToggle(goal.id, checked as boolean)
                        }
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <Label className="text-sm font-medium">
                          {goal.goal_text}
                        </Label>
                        {goal.target_value !== null && (
                          <div className="flex items-center gap-2 mt-2">
                            <Input
                              type="number"
                              className="w-24"
                              placeholder="0"
                              value={completion?.value || ''}
                              onChange={(e) => 
                                handleGoalValue(goal.id, parseFloat(e.target.value) || 0)
                              }
                            />
                            <span className="text-sm text-muted-foreground">
                              {goal.target_unit} 
                              {isMinimize ? ' (max ' : ' (target '} 
                              {goal.target_value})
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Excuse/Note for the day */}
            <div>
              <Label htmlFor={`excuse-${currentDay.date}`}>
                Any notes about this day? (optional)
              </Label>
              <Input
                id={`excuse-${currentDay.date}`}
                placeholder="e.g., Was sick, Traveling, Forgot to track..."
                value={excuses[currentDay.date] || ''}
                onChange={(e) => handleExcuseChange(currentDay.date, e.target.value)}
                className="mt-1"
              />
            </div>

            {/* Progress indicator */}
            <div className="flex gap-1 justify-center pt-2">
              {missedDays.map((_, index) => (
                <div
                  key={index}
                  className={`h-2 w-8 rounded-full ${
                    index === currentDayIndex 
                      ? 'bg-primary' 
                      : index < currentDayIndex 
                      ? 'bg-green-500' 
                      : 'bg-gray-300'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex gap-2 mt-6">
          {onSkip && (
            <Button
              variant="outline"
              onClick={onSkip}
              disabled={isSaving}
            >
              Skip for Now
            </Button>
          )}
          <Button
            onClick={handleSubmitAll}
            disabled={isSaving}
            className="flex-1"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : isLastDay ? (
              <>
                <Check className="w-4 h-4 mr-2" />
                Complete Review
              </>
            ) : (
              'Save & Continue'
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}