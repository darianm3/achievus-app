'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  Loader2, 
  Target, 
  TrendingUp, 
  TrendingDown, 
  CheckCircle, 
  XCircle,
  Activity,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface GoalProgress {
  goal: {
    id: string;
    goal_text: string;
    target_value?: number;
    target_unit?: string;
    frequency?: string;
    goal_direction?: string;
  };
  progress: number;
  target?: number;
  percentage: number;
  status: string;
  activities_count: number;
  activities: any[];
}

interface GoalProgressTrackerProps {
  goalId?: string;
  showActivities?: boolean;
  onActivityLog?: (goalId: string) => void;
}

export function GoalProgressTracker({ 
  goalId, 
  showActivities = false,
  onActivityLog 
}: GoalProgressTrackerProps) {
  const [progressData, setProgressData] = useState<GoalProgress[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedGoals, setExpandedGoals] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchProgress();
    // Refresh every 30 seconds
    const interval = setInterval(fetchProgress, 30000);
    return () => clearInterval(interval);
  }, [goalId]);

  const fetchProgress = async () => {
    try {
      const response = await fetch('/api/progress/today');
      if (!response.ok) throw new Error('Failed to fetch progress');
      
      const data = await response.json();
      
      if (goalId) {
        // Filter for specific goal
        const goalProgress = data.goals_progress.find((g: GoalProgress) => g.goal.id === goalId);
        setProgressData(goalProgress ? [goalProgress] : []);
      } else {
        setProgressData(data.goals_progress);
      }
      
      setSummary(data.summary);
    } catch (error) {
      console.error('Error fetching progress:', error);
      toast.error('Failed to load progress');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleGoalExpansion = (goalId: string) => {
    const newExpanded = new Set(expandedGoals);
    if (newExpanded.has(goalId)) {
      newExpanded.delete(goalId);
    } else {
      newExpanded.add(goalId);
    }
    setExpandedGoals(newExpanded);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'in_progress':
        return <Activity className="h-4 w-4 text-blue-600" />;
      case 'not_started':
        return <XCircle className="h-4 w-4 text-gray-400" />;
      default:
        return <Target className="h-4 w-4 text-gray-500" />;
    }
  };

  const getProgressColor = (percentage: number) => {
    if (percentage >= 100) return 'bg-green-600';
    if (percentage >= 75) return 'bg-blue-600';
    if (percentage >= 50) return 'bg-yellow-600';
    if (percentage >= 25) return 'bg-orange-600';
    return 'bg-red-600';
  };

  const formatProgress = (progress: number, unit?: string) => {
    if (unit) {
      return `${progress} ${unit}`;
    }
    return progress.toString();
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

  if (progressData.length === 0) {
    return (
      <Card>
        <CardContent className="text-center py-8">
          <p className="text-gray-500">No active goals found</p>
          <p className="text-sm text-gray-400 mt-2">Create a goal and link activities to track progress</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Card */}
      {!goalId && summary && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Today's Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-green-600">{summary.completed_goals}</p>
                <p className="text-xs text-gray-500">Completed</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-blue-600">{summary.in_progress_goals}</p>
                <p className="text-xs text-gray-500">In Progress</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-gray-400">{summary.not_started_goals}</p>
                <p className="text-xs text-gray-500">Not Started</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold">{summary.overall_completion}%</p>
                <p className="text-xs text-gray-500">Overall</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Goal Progress Cards */}
      {progressData.map((goalProgress) => {
        const isExpanded = expandedGoals.has(goalProgress.goal.id);
        
        return (
          <Card key={goalProgress.goal.id} className="overflow-hidden">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    {getStatusIcon(goalProgress.status)}
                    <CardTitle className="text-base">{goalProgress.goal.goal_text}</CardTitle>
                  </div>
                  
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    {goalProgress.goal.goal_direction === 'minimize' ? (
                      <TrendingDown className="h-4 w-4 text-orange-500" />
                    ) : (
                      <TrendingUp className="h-4 w-4 text-green-500" />
                    )}
                    <span>
                      {formatProgress(goalProgress.progress, goalProgress.goal.target_unit)} 
                      {goalProgress.target && ` / ${formatProgress(goalProgress.target, goalProgress.goal.target_unit)}`}
                    </span>
                    {goalProgress.activities_count > 0 && (
                      <Badge variant="secondary" className="text-xs">
                        {goalProgress.activities_count} activities
                      </Badge>
                    )}
                  </div>
                </div>

                {onActivityLog && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onActivityLog(goalProgress.goal.id)}
                  >
                    Log Activity
                  </Button>
                )}
              </div>
            </CardHeader>
            
            <CardContent>
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm font-medium">Progress</span>
                    <span className="text-sm text-gray-600">{Math.round(goalProgress.percentage)}%</span>
                  </div>
                  <Progress 
                    value={goalProgress.percentage} 
                    className="h-2"
                  />
                </div>

                {showActivities && goalProgress.activities.length > 0 && (
                  <div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleGoalExpansion(goalProgress.goal.id)}
                      className="w-full justify-between"
                    >
                      <span className="text-sm">View Activities</span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </Button>

                    {isExpanded && (
                      <div className="mt-2 space-y-1 pl-2 border-l-2 border-gray-200">
                        {goalProgress.activities.map((activity: any) => (
                          <div key={activity.id} className="flex items-center gap-2 text-sm text-gray-600">
                            <span>{activity.activity_type.icon}</span>
                            <span>{activity.activity_type.display_name}</span>
                            <span className="text-xs">
                              ({activity.quantity} {activity.activity_type.unit})
                            </span>
                            {activity.context_note && (
                              <span className="text-xs italic text-gray-400">
                                - {activity.context_note}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {goalProgress.status === 'not_started' && goalProgress.activities_count === 0 && (
                  <p className="text-xs text-gray-500 italic">
                    No activities logged for this goal today
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}