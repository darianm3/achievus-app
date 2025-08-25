'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
// Badge import removed - not used
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  // Target removed - not used
  Calendar, 
  ChevronRight, 
  Loader2, 
  AlertCircle,
  CheckCircle,
  XCircle,
  MinusCircle,
  TrendingUp,
  Bot,
  Trophy
} from 'lucide-react';
import { format } from 'date-fns';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClient } from '@/lib/supabase/client';
import { User } from '@supabase/supabase-js';
import { MilestoneReview } from '@/components/milestones/milestone-review';
import { Goal, ReflectionResponse } from '@/types/goals';

interface PlannedGoal {
  id: string;
  goal_text: string;
  category: string | null;
  frequency: string | null;
  target_value: number | null;
  target_unit: string | null;
  goal_direction?: string;
  motivation: string;
}

interface GoalPerformance {
  id: string;
  status: 'completed' | 'partial' | 'failed' | 'pending';
  actual_value?: number;
  notes?: string;
}

type GoalPerformanceMap = Record<string, GoalPerformance>;

export default function CheckinPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [plannedGoals, setPlannedGoals] = useState<PlannedGoal[]>([]);
  const [goalPerformance, setGoalPerformance] = useState<GoalPerformanceMap>({});
  const [isPerformanceInitialized, setIsPerformanceInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isGettingCoaching, setIsGettingCoaching] = useState(false);
  const [overallNotes, setOverallNotes] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [accountabilityScore, setAccountabilityScore] = useState<number | null>(null);
  const [patterns, setPatterns] = useState<string[]>([]);
  const [milestonesDueForReview, setMilestonesDueForReview] = useState<Goal[]>([]);
  const [showMilestoneReview, setShowMilestoneReview] = useState(false);
  const [currentMilestoneIndex, setCurrentMilestoneIndex] = useState(0);
  // dailyCheckinComplete removed - not used
  const today = new Date();
  const supabase = createClient();

  const fetchTodaysPlanning = async () => {
    try {
      console.log('Fetching planning for date:', format(today, 'yyyy-MM-dd'));
      
      // Reset state to ensure fresh data when navigating
      setGoalPerformance({});
      setIsPerformanceInitialized(false);
      
      const response = await fetch(`/api/planning?date=${format(today, 'yyyy-MM-dd')}`);
      if (!response.ok) {
        if (response.status === 401) {
          router.push('/login');
          return;
        }
        throw new Error('Failed to fetch planning');
      }
      
      const data = await response.json();
      console.log('Planning API response:', data);
      console.log('goals_completed data:', data.checkin?.goals_completed);
      
      if (!data.checkin || !data.checkin.goals_planned || data.checkin.goals_planned.length === 0) {
        // No goals planned for today
        console.log('No goals found for today');
        setPlannedGoals([]);
        setIsLoading(false);
        return; // Exit early if no goals
      } else {
        setPlannedGoals(data.checkin.goals_planned);
        
        // Only fetch progress if we have valid goals with IDs
        let goalProgress: any = {};
        const validGoals = data.checkin.goals_planned.filter((g: any) => g.id);
        
        if (validGoals.length > 0) {
          const progressResponse = await fetch('/api/progress/today');
          if (progressResponse.ok) {
            const progressData = await progressResponse.json();
            console.log('Progress data from API:', progressData);
            
            // Convert goals_progress array to map by goal ID
            if (progressData.goals_progress) {
              progressData.goals_progress.forEach((gp: any) => {
                if (gp.goal && gp.goal.id) {
                  goalProgress[gp.goal.id] = {
                    total_value: gp.progress || 0,
                    activity_count: gp.activities_count || 0,
                    frequency: gp.goal.frequency || 'daily',
                    period: gp.period || 'today'
                  };
                  console.log(`Mapped progress for goal ${gp.goal.id}:`, goalProgress[gp.goal.id]);
                }
              });
            }
            console.log('Goal progress map:', goalProgress);
          }
        }
        
        // Initialize performance tracking for each goal with actual logged data
        const initialPerformance: GoalPerformanceMap = {};
        console.log('Planned goals:', data.checkin.goals_planned);
        data.checkin.goals_planned.forEach((goal: PlannedGoal) => {
          const progress = goalProgress[goal.id];
          console.log(`Goal ${goal.id} details:`, goal);
          console.log(`Goal ${goal.id} progress:`, progress);
          let status: GoalPerformance['status'] = 'pending';
          let actual_value = progress?.total_value || 0;
          
          // Determine status based on progress
          if (progress && progress.total_value > 0) {
            if (goal.target_value) {
              const percentage = goal.goal_direction === 'minimize' 
                ? (goal.target_value / progress.total_value) * 100
                : (progress.total_value / goal.target_value) * 100;
              
              if (percentage >= 100) {
                status = 'completed';
              } else if (percentage > 0) {
                status = 'partial';
              } else {
                status = 'pending';
              }
            } else {
              // No target value, just check if any activity was logged
              status = progress.activity_count > 0 ? 'partial' : 'pending';
            }
          } else if (goal.frequency === 'weekly' && goal.target_value) {
            // For weekly goals with no progress yet, show as pending
            status = 'pending';
          }
          
          const period = goal.frequency === 'weekly' ? 'this week' : 
                        goal.frequency === 'monthly' ? 'this month' : 'today';
          const performanceData = {
            id: goal.id,
            status,
            actual_value: actual_value > 0 ? actual_value : undefined,
            notes: progress?.activity_count > 0 ? `${progress.activity_count} activities logged ${period}` : undefined
          };
          console.log(`Setting initial performance for goal ${goal.id}:`, performanceData);
          initialPerformance[goal.id] = performanceData;
        });
        console.log('About to set goal performance with entries:', Object.entries(initialPerformance));
        
        // Check if there's already completed checkin data with proper structure
        if (data.checkin.goals_completed && Array.isArray(data.checkin.goals_completed) && data.checkin.goals_completed.length > 0) {
          // Verify the data structure is correct (should have 'status' field)
          const firstItem = data.checkin.goals_completed[0];
          console.log('First item in goals_completed:', firstItem);
          console.log('Has status field?', firstItem && 'status' in firstItem);
          if (firstItem && 'status' in firstItem && firstItem.status !== undefined) {
            const existingPerformance: GoalPerformanceMap = {};
            data.checkin.goals_completed.forEach((perf: GoalPerformance) => {
              existingPerformance[perf.id] = {
                id: perf.id,
                status: perf.status,
                actual_value: perf.actual_value,
                notes: perf.notes
              };
            });
            console.log('Using existing completed performance:', existingPerformance);
            setGoalPerformance(existingPerformance);
            setAccountabilityScore(data.checkin.accountability_score);
            setAiResponse(data.checkin.ai_response || '');
          } else {
            // goals_completed has wrong structure, use calculated performance
            console.log('goals_completed has wrong structure, using calculated performance');
            console.log('Using calculated initial performance:', initialPerformance);
            setGoalPerformance(initialPerformance);
          }
        } else {
          console.log('No existing performance, using calculated initial performance:', initialPerformance);
          setGoalPerformance(initialPerformance);
        }
        setIsPerformanceInitialized(true);
      }
    } catch (error) {
      console.error('Error fetching planning:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const checkMilestoneReviews = async () => {
    try {
      const response = await fetch('/api/milestones/reviews');
      if (response.ok) {
        const { milestones_due } = await response.json();
        setMilestonesDueForReview(milestones_due || []);
      }
    } catch (error) {
      console.error('Error checking milestone reviews:', error);
    }
  };

  useEffect(() => {
    const init = async () => {
      console.log('Initializing checkin page...');
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.log('No user found, redirecting to login');
        router.push('/login');
        return;
      }
      console.log('User found:', user.email);
      setUser(user);
      
      // Fetch data after user is set
      await fetchTodaysPlanning();
      await checkMilestoneReviews();
    };
    
    init();
  }, []); // Empty dependency array - run once on mount

  // Debug effect to log when goalPerformance changes
  useEffect(() => {
    console.log('Goal performance state updated:', goalPerformance);
    console.log('Number of goals with performance:', Object.keys(goalPerformance).length);
  }, [goalPerformance]);

  const updateGoalPerformance = (goalId: string, updates: Partial<GoalPerformance>) => {
    const current = goalPerformance[goalId] || { id: goalId, status: 'pending' };
    setGoalPerformance(prev => ({
      ...prev,
      [goalId]: { ...current, ...updates }
    }));
  };

  const calculateAccountabilityScore = () => {
    let totalPoints = 0;
    const maxPoints = plannedGoals.length * 100;
    
    plannedGoals.forEach(goal => {
      const perf = goalPerformance[goal.id];
      if (!perf) return;
      
      if (perf.status === 'completed') {
        totalPoints += 100;
      } else if (perf.status === 'partial') {
        // For numeric goals, calculate partial credit
        if (goal.target_value && perf.actual_value) {
          const percentage = goal.goal_direction === 'minimize' 
            ? Math.max(0, Math.min(100, (goal.target_value / perf.actual_value) * 100))
            : Math.min(100, (perf.actual_value / goal.target_value) * 100);
          totalPoints += Math.round(percentage);
        } else {
          totalPoints += 50; // Default partial credit
        }
      }
      // Failed goals get 0 points
    });
    
    return maxPoints > 0 ? Math.round((totalPoints / maxPoints) * 100) : 0;
  };

  const detectPatterns = async () => {
    // This would normally analyze historical data
    // For now, we'll check for simple patterns in the current check-in
    const detectedPatterns = [];
    
    const failedGoals = Object.values(goalPerformance).filter(p => p.status === 'failed');
    const partialGoals = Object.values(goalPerformance).filter(p => p.status === 'partial');
    
    if (failedGoals.length > 2) {
      detectedPatterns.push("Multiple goal failures detected - consider reducing daily goal count");
    }
    
    if (partialGoals.length > failedGoals.length && partialGoals.length > 1) {
      detectedPatterns.push("Pattern of partial completion - goals might be too ambitious");
    }
    
    // Check for specific category patterns
    const failedCategories = failedGoals.map(fg => {
      const goal = plannedGoals.find(g => g.id === fg.id);
      return goal?.category;
    }).filter(Boolean);
    
    if (failedCategories.includes('fitness') && failedCategories.filter(c => c === 'fitness').length > 0) {
      detectedPatterns.push("Fitness goals consistently challenging - consider smaller steps");
    }
    
    return detectedPatterns;
  };

  const getAICoaching = async () => {
    setIsGettingCoaching(true);
    try {
      const score = calculateAccountabilityScore();
      setAccountabilityScore(score);
      
      const detectedPatterns = await detectPatterns();
      setPatterns(detectedPatterns);
      
      // Prepare performance summary
      const performanceSummary = plannedGoals.map(goal => {
        const perf = goalPerformance[goal.id];
        return {
          goal: goal.goal_text,
          status: perf?.status || 'pending',
          actual_value: perf?.actual_value,
          target_value: goal.target_value,
          target_unit: goal.target_unit,
          notes: perf?.notes
        };
      });
      
      const message = `Evening check-in results:
      
Accountability Score: ${score}%

Performance:
${performanceSummary.map(p => `- ${p.goal}: ${p.status}${p.actual_value ? ` (${p.actual_value}${p.target_value ? `/${p.target_value}` : ''} ${p.target_unit || ''})` : ''}${p.notes ? ` - ${p.notes}` : ''}`).join('\n')}

${overallNotes ? `Overall reflection: ${overallNotes}` : ''}
${detectedPatterns.length > 0 ? `\nPatterns detected: ${detectedPatterns.join(', ')}` : ''}

Please provide accountability coaching based on my performance. Be direct and honest about what I need to improve.`;
      
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          message,
          context: 'checkin' // Add context to let AI know this is a check-in
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setAiResponse(data.message);
      }
    } catch (error) {
      console.error('Error getting AI coaching:', error);
    } finally {
      setIsGettingCoaching(false);
    }
  };

  const saveCheckin = async (redirectTo: string = '/planning') => {
    setIsSaving(true);
    try {
      const score = accountabilityScore ?? calculateAccountabilityScore();
      const completedGoals = Object.values(goalPerformance);
      
      const response = await fetch('/api/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: format(today, 'yyyy-MM-dd'),
          goals_completed: completedGoals,
          excuse_given: overallNotes,
          ai_response: aiResponse,
          accountability_score: score,
          pattern_detected: patterns.length > 0 ? patterns.join('; ') : null
        }),
      });

      if (response.ok) {
        // Check if there are milestone reviews to complete
        if (milestonesDueForReview.length > 0 && !showMilestoneReview) {
          setShowMilestoneReview(true);
          setCurrentMilestoneIndex(0);
        } else {
          router.push(redirectTo);
        }
      } else {
        throw new Error('Failed to save check-in');
      }
    } catch (error) {
      console.error('Error saving check-in:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const submitMilestoneReview = async (milestoneId: string, responses: ReflectionResponse[]) => {
    try {
      const response = await fetch('/api/milestones/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          milestone_id: milestoneId,
          reflection_responses: responses
        }),
      });

      if (response.ok) {
        // Move to next milestone or complete
        if (currentMilestoneIndex < milestonesDueForReview.length - 1) {
          setCurrentMilestoneIndex(currentMilestoneIndex + 1);
        } else {
          // All milestone reviews complete
          router.push('/planning');
        }
      } else {
        throw new Error('Failed to save milestone review');
      }
    } catch (error) {
      console.error('Error saving milestone review:', error);
    }
  };

  const skipMilestoneReview = () => {
    if (currentMilestoneIndex < milestonesDueForReview.length - 1) {
      setCurrentMilestoneIndex(currentMilestoneIndex + 1);
    } else {
      router.push('/planning');
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'partial':
        return <MinusCircle className="w-5 h-5 text-yellow-600" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-600" />;
      default:
        return <AlertCircle className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-50 border-green-200';
      case 'partial':
        return 'bg-yellow-50 border-yellow-200';
      case 'failed':
        return 'bg-red-50 border-red-200';
      default:
        return '';
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto py-6 flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (plannedGoals.length === 0 && !showMilestoneReview) {
    return (
      <div className="container mx-auto px-4 py-4 lg:py-6 max-w-4xl">
          <Card>
            <CardHeader>
              <CardTitle>No Goals for Today</CardTitle>
              <CardDescription>
                You haven&apos;t planned any goals for today. Start with evening planning!
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={() => router.push('/planning')}>
                Plan Tomorrow&apos;s Goals
              </Button>
            </CardContent>
          </Card>
        </div>
    );
  }

  // Show milestone review if daily checkin is complete
  if (showMilestoneReview && milestonesDueForReview.length > 0) {
    const currentMilestone = milestonesDueForReview[currentMilestoneIndex];
    
    return (
      <div className="container mx-auto px-4 py-4 lg:py-6 max-w-4xl">
          <div className="mb-6">
            <h1 className="text-2xl lg:text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Milestone Review
            </h1>
            <p className="text-sm lg:text-base text-gray-600 mt-1">
              Time for your scheduled reflection on your long-term goals
            </p>
          </div>

          {milestonesDueForReview.length > 1 && (
            <div className="mb-4">
              <div className="flex items-center justify-between text-sm text-gray-600">
                <span>Review {currentMilestoneIndex + 1} of {milestonesDueForReview.length}</span>
                <div className="flex gap-1">
                  {milestonesDueForReview.map((_, idx) => (
                    <div
                      key={idx}
                      className={`w-2 h-2 rounded-full ${
                        idx === currentMilestoneIndex ? 'bg-primary' :
                        idx < currentMilestoneIndex ? 'bg-green-500' : 'bg-gray-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          <Alert className="mb-6 bg-purple-50 border-purple-200">
            <Trophy className="h-4 w-4" />
            <AlertDescription>
              {currentMilestone.review_cadence === 'weekly' ? 
                "It&apos;s time for your weekly reflection!" :
               currentMilestone.review_cadence === 'monthly' ? 
                "It&apos;s time for your monthly reflection!" :
                "It&apos;s time for your quarterly reflection!"}
              {' '}Let&apos;s review how you&apos;re doing on your {currentMilestone.milestone_type === 'identity' ? 'identity' : 'achievement'} milestone.
            </AlertDescription>
          </Alert>

          <MilestoneReview
            milestone={currentMilestone}
            linkedGoals={currentMilestone.child_goals || []}
            onSubmit={(responses) => submitMilestoneReview(currentMilestone.id, responses)}
            onSkip={skipMilestoneReview}
          />
        </div>
    );
  }

  console.log('Rendering main checkin view with goals:', plannedGoals);
  console.log('Goal performance object:', goalPerformance);
  
  return (
    <div className="container mx-auto px-4 py-4 lg:py-6 max-w-4xl">
        <div className="mb-6">
          <h1 className="text-2xl lg:text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Evening Check-in
          </h1>
          <p className="text-sm lg:text-base text-gray-600 mt-1">
            How did you do with today&apos;s goals? Be honest - I&apos;m here to help you improve.
          </p>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Today&apos;s Performance - {format(today, 'EEEE, MMMM d, yyyy')}
            </CardTitle>
            <CardDescription>
              {isPerformanceInitialized ? 
                'Your logged activities have been auto-populated. Adjust as needed before confirming.' :
                'Loading your progress data...'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {plannedGoals.map((goal) => {
              const perf = goalPerformance[goal.id] || { id: goal.id, status: 'pending' as const };
              console.log(`Rendering goal ${goal.id}:`, goal.goal_text);
              console.log(`  Performance data:`, perf);
              console.log(`  Status: ${perf.status}, Value: ${perf.actual_value || 0}`);
              return (
                <div
                  key={goal.id}
                  className={`p-4 rounded-lg border transition-colors ${getStatusColor(perf?.status || '')}`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-medium flex items-center gap-2">
                          {getStatusIcon(perf?.status || 'pending')}
                          {goal.goal_text}
                        </h3>
                        <p className="text-sm text-muted-foreground mt-1">
                          Motivation: {goal.motivation}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor={`status-${goal.id}`}>Status</Label>
                        <Select
                          value={perf.status}
                          onValueChange={(value) => updateGoalPerformance(goal.id, { 
                            status: value as GoalPerformance['status'] 
                          })}
                        >
                          <SelectTrigger id={`status-${goal.id}`}>
                            <SelectValue>
                              {perf.status === 'completed' ? 'Completed' :
                               perf.status === 'partial' ? 'Partial' :
                               perf.status === 'failed' ? 'Failed' : 'Not Done'}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pending">Not Done</SelectItem>
                            <SelectItem value="completed">Completed</SelectItem>
                            <SelectItem value="partial">Partial</SelectItem>
                            <SelectItem value="failed">Failed</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {(goal.target_value || goal.frequency === 'weekly' || goal.frequency === 'monthly') && (
                        <div>
                          <Label htmlFor={`actual-${goal.id}`}>
                            Actual {goal.target_unit || 'Value'}
                            {perf.actual_value && perf.notes?.includes('activities logged') && (
                              <span className="ml-2 text-xs text-blue-600">(from activities)</span>
                            )}
                          </Label>
                          <Input
                            id={`actual-${goal.id}`}
                            type="number"
                            placeholder={goal.target_value ? `Target: ${goal.target_value}` : 'Enter value'}
                            value={perf.actual_value ?? ''}
                            onChange={(e) => updateGoalPerformance(goal.id, {
                              actual_value: e.target.value ? parseFloat(e.target.value) : undefined,
                              notes: perf.notes?.includes('activities logged') ? '' : perf.notes // Clear the auto-generated note when manually editing
                            })}
                          />
                        </div>
                      )}
                    </div>

                    <div>
                      <Label htmlFor={`notes-${goal.id}`}>
                        Notes (What happened?)
                      </Label>
                      <Textarea
                        id={`notes-${goal.id}`}
                        placeholder="What helped or hindered your progress?"
                        value={perf.notes || ''}
                        onChange={(e) => updateGoalPerformance(goal.id, {
                          notes: e.target.value
                        })}
                        rows={2}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Overall Reflection</CardTitle>
            <CardDescription>
              Any additional thoughts about today&apos;s performance?
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="What patterns do you notice? What will you do differently tomorrow?"
              value={overallNotes}
              onChange={(e) => setOverallNotes(e.target.value)}
              rows={4}
            />
          </CardContent>
        </Card>

        {accountabilityScore !== null && (
          <Card className="mb-6 border-primary">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Accountability Score
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center">
                <div className="text-5xl font-bold text-primary mb-2">
                  {accountabilityScore}%
                </div>
                <p className="text-muted-foreground">
                  {accountabilityScore >= 80 ? "Excellent work! Keep it up!" :
                   accountabilityScore >= 60 ? "Good effort! Room for improvement." :
                   accountabilityScore >= 40 ? "Keep pushing! You can do better." :
                   "Tomorrow is a new opportunity. Learn from today."}
                </p>
              </div>
              
              {patterns.length > 0 && (
                <Alert className="mt-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Patterns Detected:</strong>
                    <ul className="mt-2 space-y-1">
                      {patterns.map((pattern, idx) => (
                        <li key={idx} className="text-sm">• {pattern}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        )}

        {aiResponse && (
          <Card className="mb-6 bg-primary/5 border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bot className="w-5 h-5" />
                Coach Feedback
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap">{aiResponse}</p>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          {!aiResponse && (
            <Button
              onClick={getAICoaching}
              disabled={isGettingCoaching}
              variant="outline"
              className="flex-1"
            >
              {isGettingCoaching ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  <span className="hidden sm:inline">Getting Coach Feedback...</span>
                  <span className="sm:hidden">Getting Feedback...</span>
                </>
              ) : (
                <>
                  <Bot className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">Get Coach Feedback</span>
                  <span className="sm:hidden">Get Feedback</span>
                </>
              )}
            </Button>
          )}
          
          {aiResponse && (
            <>
              <Button
                onClick={() => saveCheckin('/')}
                disabled={isSaving}
                variant="outline"
                className="flex-1"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <span className="hidden sm:inline">Save & Go Home</span>
                    <span className="sm:hidden">Go Home</span>
                  </>
                )}
              </Button>
              
              <Button
                onClick={() => saveCheckin('/planning')}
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
                    <span className="hidden sm:inline">Continue to Planning</span>
                    <span className="sm:hidden">Planning</span>
                    <ChevronRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </Button>
            </>
          )}
          
          {!aiResponse && (
            <Button
              onClick={() => saveCheckin('/planning')}
              disabled={isSaving || Object.values(goalPerformance).every(p => p.status === 'pending')}
              className="flex-1"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  Save & Continue
                  <ChevronRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          )}
        </div>
    </div>
  );
}