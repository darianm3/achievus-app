'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  Minus, 
  Plus, 
  Target, 
  TrendingDown, 
  TrendingUp,
  CheckCircle2,
  XCircle,
  AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { aiFeedback } from '@/components/ai/ai-feedback';

export type GoalType = 'minimize' | 'maximize' | 'binary';

interface GoalTrackerProps {
  goal: {
    id: string;
    goal_text: string;
    goal_type: GoalType;
    target_value: number | null;
    target_unit: string | null;
    category: string | null;
  };
  currentValue: number;
  onValueChange: (goalId: string, value: number) => void;
  personalityLevel?: number;
  className?: string;
}

export function GoalTracker({ goal, currentValue, onValueChange, personalityLevel = 5, className }: GoalTrackerProps) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [previousValue, setPreviousValue] = useState(currentValue);
  const [localValue, setLocalValue] = useState(currentValue);
  const feedbackTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isSliderRef = useRef(false);

  useEffect(() => {
    setPreviousValue(currentValue);
    setLocalValue(currentValue);
  }, [currentValue]);

  useEffect(() => {
    // Clean up timeout on unmount
    return () => {
      if (feedbackTimeoutRef.current) {
        clearTimeout(feedbackTimeoutRef.current);
      }
    };
  }, []);

  const triggerAIFeedback = async (newValue: number, oldValue: number) => {
    // Trigger AI feedback based on the change
    if (goal.goal_type === 'binary') {
      if (newValue > 0 && oldValue === 0) {
        // Goal completed
        await aiFeedback.goalComplete(goal.goal_text, personalityLevel);
      } else if (newValue === 0 && oldValue > 0) {
        // Goal unchecked
        await aiFeedback.goalSkipped(goal.goal_text, personalityLevel);
      }
    } else if (goal.goal_type === 'maximize' && goal.target_value) {
      if (newValue >= goal.target_value && oldValue < goal.target_value) {
        // Reached target
        await aiFeedback.goalComplete(goal.goal_text, personalityLevel);
      } else if (newValue > oldValue && newValue < goal.target_value) {
        // Making progress - only show for significant changes
        const percentChange = Math.abs(newValue - oldValue) / goal.target_value;
        if (percentChange >= 0.1) { // Only show feedback for 10%+ changes
          await aiFeedback.goalProgress(goal.goal_text, newValue, goal.target_value, personalityLevel);
        }
      }
    } else if (goal.goal_type === 'minimize' && goal.target_value !== null) {
      if (newValue > goal.target_value && oldValue <= goal.target_value) {
        // Exceeded limit
        await aiFeedback.goalFailed(goal.goal_text, personalityLevel);
      } else if (newValue <= goal.target_value && newValue > 0 && oldValue > goal.target_value) {
        // Back within limit
        await aiFeedback.goalProgress(goal.goal_text, newValue, goal.target_value, personalityLevel);
      }
    }
  };

  const handleValueChange = (newValue: number, isFromSlider = false) => {
    setIsUpdating(true);
    setLocalValue(newValue);
    onValueChange(goal.id, newValue);
    
    // Clear existing timeout
    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current);
    }

    if (isFromSlider) {
      // For slider, debounce the AI feedback
      isSliderRef.current = true;
      feedbackTimeoutRef.current = setTimeout(async () => {
        await triggerAIFeedback(newValue, previousValue);
        setPreviousValue(newValue);
        isSliderRef.current = false;
      }, 1000); // Wait 1 second after slider stops moving
    } else {
      // For buttons/checkbox, trigger immediately
      triggerAIFeedback(newValue, previousValue);
      setPreviousValue(newValue);
    }
    
    setTimeout(() => setIsUpdating(false), 300);
  };

  const getProgressPercentage = () => {
    if (!goal.target_value) return 0;
    
    if (goal.goal_type === 'maximize') {
      // Allow going over 100% for maximize goals
      return (currentValue / goal.target_value) * 100;
    } else if (goal.goal_type === 'minimize') {
      // For minimize goals, show progress up to the limit
      return Math.min((currentValue / goal.target_value) * 100, 200);
    }
    return currentValue > 0 ? 100 : 0;
  };

  const getStatusColor = () => {
    if (!goal.target_value) return 'default';
    
    if (goal.goal_type === 'maximize') {
      if (currentValue >= goal.target_value * 1.5) return 'excellent'; // 150%+ is excellent
      if (currentValue >= goal.target_value) return 'success';
      if (currentValue >= goal.target_value * 0.5) return 'warning';
      return 'default';
    } else if (goal.goal_type === 'minimize') {
      if (currentValue === 0) return 'success';
      if (currentValue <= goal.target_value) return 'warning';
      if (currentValue <= goal.target_value * 1.5) return 'danger';
      return 'critical'; // Over 150% of limit is critical
    }
    
    return currentValue > 0 ? 'success' : 'default';
  };

  const statusColors = {
    excellent: 'bg-gradient-to-r from-green-50 to-emerald-50 border-emerald-300',
    success: 'bg-green-50 border-green-200',
    warning: 'bg-yellow-50 border-yellow-200',
    danger: 'bg-red-50 border-red-200',
    critical: 'bg-red-100 border-red-400',
    default: 'hover:bg-muted/50'
  };

  const progressColors = {
    excellent: 'bg-gradient-to-r from-green-500 to-emerald-500',
    success: 'bg-green-500',
    warning: 'bg-yellow-500',
    danger: 'bg-red-500',
    critical: 'bg-red-600',
    default: 'bg-gray-500'
  };

  const status = getStatusColor();

  if (goal.goal_type === 'binary') {
    return (
      <div className={cn(
        'flex items-center space-x-3 p-4 rounded-lg border transition-all',
        currentValue > 0 ? statusColors.success : statusColors.default,
        className
      )}>
        <Checkbox
          id={`goal-${goal.id}`}
          checked={currentValue > 0}
          onCheckedChange={(checked) => handleValueChange(checked ? 1 : 0, false)}
          className="mt-0.5"
        />
        <div className="flex-1">
          <label
            htmlFor={`goal-${goal.id}`}
            className={cn(
              'text-sm font-medium cursor-pointer',
              currentValue > 0 && 'line-through text-muted-foreground'
            )}
          >
            {goal.goal_text}
          </label>
          {goal.category && (
            <p className="text-xs text-muted-foreground mt-1">
              {goal.category}
            </p>
          )}
        </div>
        {currentValue > 0 && (
          <CheckCircle2 className="w-5 h-5 text-green-600" />
        )}
      </div>
    );
  }

  if (goal.goal_type === 'minimize') {
    return (
      <div className={cn(
        'p-4 rounded-lg border transition-all',
        statusColors[status],
        className
      )}>
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <TrendingDown className="w-4 h-4 text-orange-500" />
              <h4 className="text-sm font-medium">{goal.goal_text}</h4>
            </div>
            {goal.category && (
              <p className="text-xs text-muted-foreground">
                {goal.category}
              </p>
            )}
          </div>
          <div className="text-right">
            <div className="text-lg font-bold">
              {currentValue}
              {goal.target_value && (
                <span className="text-sm font-normal text-muted-foreground">
                  /{goal.target_value}
                </span>
              )}
            </div>
            {goal.target_unit && (
              <p className="text-xs text-muted-foreground">{goal.target_unit}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleValueChange(Math.max(0, currentValue - 1), false)}
            disabled={currentValue === 0}
            className="h-8 w-8 p-0"
          >
            <Minus className="w-4 h-4" />
          </Button>
          
          <div className="flex-1">
            {goal.target_value && (
              <div className="relative">
                <Progress 
                  value={Math.min(getProgressPercentage(), 100)} 
                  className={cn('h-2')}
                />
                {getProgressPercentage() > 100 && (
                  <div className="absolute inset-0 rounded-full overflow-hidden">
                    <div 
                      className={cn('h-full transition-all', progressColors[status])}
                      style={{ width: `${Math.min(getProgressPercentage(), 200)}%` }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleValueChange(currentValue + 1, false)}
            className={cn(
              "h-8 w-8 p-0",
              status === 'critical' && "border-red-400 hover:bg-red-50"
            )}
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>

        {currentValue > (goal.target_value || 0) && goal.target_value && (
          <div className={cn(
            "mt-2 flex items-center gap-1 text-xs",
            currentValue > goal.target_value * 1.5 ? "text-red-700 font-medium" : "text-red-600"
          )}>
            <AlertCircle className="w-3 h-3" />
            {currentValue > goal.target_value * 2 
              ? `Way over limit (${Math.round((currentValue / goal.target_value) * 100)}%)`
              : currentValue > goal.target_value * 1.5
              ? `Significantly over limit`
              : `Over target limit`}
          </div>
        )}
      </div>
    );
  }

  // Maximize goal
  return (
    <div className={cn(
      'p-4 rounded-lg border transition-all',
      statusColors[status],
      className
    )}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp className="w-4 h-4 text-blue-500" />
            <h4 className="text-sm font-medium">{goal.goal_text}</h4>
          </div>
          {goal.category && (
            <p className="text-xs text-muted-foreground">
              {goal.category}
            </p>
          )}
        </div>
        <div className="text-right">
          <div className="text-lg font-bold">
            {currentValue}
            {goal.target_value && (
              <span className="text-sm font-normal text-muted-foreground">
                /{goal.target_value}
              </span>
            )}
          </div>
          {goal.target_unit && (
            <p className="text-xs text-muted-foreground">{goal.target_unit}</p>
          )}
        </div>
      </div>

      {goal.target_value && goal.target_value <= 10 ? (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleValueChange(Math.max(0, currentValue - 1), false)}
            disabled={currentValue === 0}
            className="h-8 w-8 p-0"
          >
            <Minus className="w-4 h-4" />
          </Button>
          
          <div className="flex-1">
            <div className="relative">
              <Progress 
                value={Math.min(getProgressPercentage(), 100)} 
                className={cn('h-2')}
              />
              {getProgressPercentage() > 100 && (
                <div className="absolute inset-0 rounded-full overflow-hidden">
                  <div 
                    className={cn('h-full transition-all', progressColors[status])}
                    style={{ width: `${Math.min(getProgressPercentage(), 200)}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleValueChange(currentValue + 1, false)}
            className={cn(
              "h-8 w-8 p-0",
              status === 'excellent' && "border-emerald-400 hover:bg-emerald-50"
            )}
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <Slider
            value={[localValue]}
            onValueChange={([value]) => handleValueChange(value, true)}
            max={Math.max((goal.target_value || 50) * 2, localValue + 10)}
            step={1}
            className="w-full"
          />
          <div className="relative">
            <Progress 
              value={Math.min(getProgressPercentage(), 100)} 
              className={cn('h-2')}
            />
            {getProgressPercentage() > 100 && (
              <div className="absolute inset-0 rounded-full overflow-hidden">
                <div 
                  className={cn('h-full transition-all', progressColors[status])}
                  style={{ width: `${Math.min(getProgressPercentage(), 200)}%` }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {currentValue >= (goal.target_value || 0) && goal.target_value && (
        <div className={cn(
          "mt-2 flex items-center gap-1 text-xs",
          currentValue >= goal.target_value * 1.5 ? "text-emerald-700 font-medium" : "text-green-600"
        )}>
          <CheckCircle2 className="w-3 h-3" />
          {currentValue >= goal.target_value * 2
            ? `Outstanding! ${Math.round((currentValue / goal.target_value) * 100)}% of target! 🌟`
            : currentValue >= goal.target_value * 1.5
            ? `Excellent work! ${Math.round((currentValue / goal.target_value) * 100)}% of target!`
            : `Target achieved!`}
        </div>
      )}
    </div>
  );
}