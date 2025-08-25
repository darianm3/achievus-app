'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Trophy, Heart, Sparkles, Loader2, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Goal, ReflectionResponse, MilestoneHealthScore } from '@/types/goals';
import { calculateMilestoneHealth, getHealthStatusColor, getHealthStatusIcon } from '@/lib/milestone-health';

interface MilestoneReviewMockProps {
  milestone: Goal;
  linkedGoals: Goal[];
  onSubmit: (responses: ReflectionResponse[]) => Promise<void>;
  onSkip?: () => void;
  mockQuestions?: string[]; // Allow passing mock questions for testing
}

interface GoalHealthRowProps {
  goal: Goal;
  score: number;
}

function GoalHealthRow({ goal, score }: GoalHealthRowProps) {
  const percentage = Math.round(score * 100);
  const getTrendIcon = () => {
    if (percentage >= 80) return <TrendingUp className="w-4 h-4 text-green-600" />;
    if (percentage >= 50) return <Minus className="w-4 h-4 text-yellow-600" />;
    return <TrendingDown className="w-4 h-4 text-red-600" />;
  };

  return (
    <div className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
      <div className="flex items-center gap-2 flex-1">
        <span className="text-sm font-medium">{goal.goal_text}</span>
        {getTrendIcon()}
      </div>
      <div className="flex items-center gap-2">
        <Progress value={percentage} className="w-24 h-2" />
        <span className="text-sm font-semibold w-12 text-right">{percentage}%</span>
      </div>
    </div>
  );
}

function HealthBadge({ status }: { status: MilestoneHealthScore['status'] }) {
  const colors = {
    'on-track': 'bg-green-100 text-green-800 border-green-200',
    'at-risk': 'bg-yellow-100 text-yellow-800 border-yellow-200',
    'off-track': 'bg-red-100 text-red-800 border-red-200'
  };

  const labels = {
    'on-track': 'On Track',
    'at-risk': 'At Risk',
    'off-track': 'Off Track'
  };

  return (
    <Badge variant="outline" className={`${colors[status]} font-semibold`}>
      {getHealthStatusIcon(status)} {labels[status]}
    </Badge>
  );
}

export function MilestoneReviewMock({ 
  milestone, 
  linkedGoals, 
  onSubmit, 
  onSkip,
  mockQuestions 
}: MilestoneReviewMockProps) {
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [questions, setQuestions] = useState<string[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Calculate health score based on completion_history for mock data
  const healthScore = calculateMilestoneHealth(
    linkedGoals.map(goal => {
      const completed = (goal as any).completion_history?.filter(Boolean).length || 0;
      const required = (goal as any).completion_history?.length || 7;
      const weight = milestone.success_criteria?.goal_weights?.[goal.id] || 1;
      
      return {
        goal,
        weight,
        periodPerformance: {
          completed,
          required
        }
      };
    })
  );

  const isIdentity = milestone.milestone_type === 'identity';

  useEffect(() => {
    generateMockQuestions();
  }, [milestone.id, healthScore.status]);

  const generateMockQuestions = async () => {
    setIsLoadingQuestions(true);
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    if (mockQuestions) {
      setQuestions(mockQuestions);
    } else {
      // Generate context-aware questions based on health status
      const contextualQuestions = getContextualQuestions(
        milestone,
        linkedGoals,
        healthScore
      );
      setQuestions(contextualQuestions);
    }
    
    setIsLoadingQuestions(false);
  };

  const getContextualQuestions = (
    milestone: Goal,
    linkedGoals: Goal[],
    healthScore: any
  ): string[] => {
    const status = healthScore.status;
    const milestoneText = milestone.goal_text.toLowerCase();
    
    // Generate questions based on status and milestone type
    if (status === 'on-track') {
      if (milestoneText.includes('parent')) {
        return [
          "Your reading streak hit 6 days - which story got the best reaction from the kids?",
          "Family dinner consistency improved - what made the difference this week?",
          "What's one special moment next week you want to be fully present for?"
        ];
      } else if (milestoneText.includes('financ')) {
        return [
          "You tracked spending consistently - what spending patterns surprised you?",
          "Your savings goal is on track - what helped you stay disciplined?",
          "What financial decision this week best reflected your values?"
        ];
      } else if (milestoneText.includes('partner')) {
        return [
          "Daily check-ins happened regularly - what topics brought you closer?",
          "Date night was successful - what made it meaningful?",
          "What gesture of appreciation had the biggest impact?"
        ];
      }
    } else if (status === 'at-risk') {
      if (milestoneText.includes('parent')) {
        return [
          "Despite missing some goals, what parenting win are you proud of?",
          "Tuesday and Thursday were tough - what was different those days?",
          "Which routine needs the most support to succeed next week?"
        ];
      } else if (milestoneText.includes('financ')) {
        return [
          "You tracked spending 4 out of 7 days - what patterns did you notice?",
          "Budget review was missed - what would help you prioritize this?",
          "What's your biggest financial temptation and how will you handle it?"
        ];
      } else if (milestoneText.includes('partner')) {
        return [
          "Connection felt inconsistent - what moments still worked well?",
          "What external factors affected your relationship time this week?",
          "What's one small daily habit that could strengthen your bond?"
        ];
      }
    } else { // off-track
      if (milestoneText.includes('parent')) {
        return [
          "It was a challenging week - what one moment made you feel like a good parent?",
          "What specific obstacles kept getting in the way?",
          "What's the smallest step you can take tomorrow to reconnect with your kids?"
        ];
      } else if (milestoneText.includes('financ')) {
        return [
          "Financial habits slipped - what triggered the change?",
          "Without judgment, what made tracking feel difficult this week?",
          "What's one tiny financial win you can achieve tomorrow?"
        ];
      } else if (milestoneText.includes('partner')) {
        return [
          "Despite missing goals, what relationship strength showed up anyway?",
          "What got in the way this week and how can you address it together?",
          "What's the smallest gesture that would mean the most to your partner?"
        ];
      }
    }
    
    // Default fallback questions
    return [
      "What specific moments this week aligned with this goal?",
      "What got in the way and how did you handle it?",
      "What's one specific thing you'll do differently next week?"
    ];
  };

  const handleSubmit = async () => {
    const reflectionResponses: ReflectionResponse[] = questions
      .filter(question => responses[question])
      .map(question => ({
        prompt: question,
        response: responses[question]
      }));

    if (reflectionResponses.length === 0) {
      setError('Please answer at least one reflection question');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onSubmit(reflectionResponses);
    } catch (error) {
      console.error('Failed to submit review:', error);
      setError('Failed to save your review. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className={`border-2 ${isIdentity ? 'border-purple-200 bg-gradient-to-br from-purple-50 to-indigo-50' : 'border-yellow-200 bg-gradient-to-br from-yellow-50 to-orange-50'}`}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isIdentity ? (
              <Heart className="w-5 h-5 text-purple-600" />
            ) : (
              <Trophy className="w-5 h-5 text-yellow-600" />
            )}
            <CardTitle>
              {milestone.review_cadence === 'weekly' ? 'Weekly' : 
               milestone.review_cadence === 'monthly' ? 'Monthly' : 
               milestone.review_cadence === 'quarterly' ? 'Quarterly' : ''} 
              Reflection: {milestone.goal_text}
            </CardTitle>
          </div>
          <HealthBadge status={healthScore.status} />
        </div>
        <CardDescription>
          Take a moment to reflect on your progress and learnings
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Health Score Summary */}
        <div className="bg-white rounded-lg p-4 shadow-sm">
          <h4 className="font-medium mb-3">
            This {milestone.review_cadence === 'weekly' ? "Week's" : 
                  milestone.review_cadence === 'monthly' ? "Month's" : 
                  "Quarter's"} Progress
          </h4>
          <div className="space-y-2">
            {linkedGoals.length > 0 ? (
              linkedGoals.map(goal => (
                <GoalHealthRow 
                  key={goal.id}
                  goal={goal}
                  score={healthScore.goalScores[goal.id] || 0}
                />
              ))
            ) : (
              <p className="text-sm text-gray-600">No linked goals to track</p>
            )}
          </div>
          <div className="mt-4 pt-4 border-t">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-600">Overall Health Score</span>
              <div className="flex items-center gap-2">
                <Progress value={healthScore.score * 100} className="w-32 h-3" />
                <span className="font-bold text-lg">{Math.round(healthScore.score * 100)}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Mock Banner */}
        <Alert className="bg-blue-50 border-blue-200">
          <AlertDescription className="text-sm">
            <strong>Test Mode:</strong> This is a mock component for testing. Questions are generated based on milestone context without API calls.
          </AlertDescription>
        </Alert>

        {/* AI-Generated Reflection Questions */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <h4 className="font-medium">Reflection Questions</h4>
            <Badge variant="outline" className="text-xs">
              <Sparkles className="w-3 h-3 mr-1" />
              Context-Based (Mock)
            </Badge>
          </div>

          {isLoadingQuestions ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="ml-2 text-sm text-gray-600">Generating contextual questions...</span>
            </div>
          ) : (
            questions.map((question, idx) => (
              <div key={idx} className="space-y-2">
                <Label className="flex items-start gap-2">
                  <span className={`font-semibold ${isIdentity ? 'text-purple-600' : 'text-yellow-600'}`}>
                    {idx + 1}.
                  </span>
                  {question}
                </Label>
                <Textarea
                  value={responses[question] || ''}
                  onChange={(e) => setResponses({
                    ...responses,
                    [question]: e.target.value
                  })}
                  placeholder="Take a moment to reflect..."
                  className="mt-1 min-h-[80px] bg-white"
                />
              </div>
            ))
          )}
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex gap-3">
          {onSkip && (
            <Button 
              onClick={onSkip} 
              variant="outline"
              disabled={isSubmitting}
            >
              Skip for Now
            </Button>
          )}
          <Button 
            onClick={handleSubmit}
            disabled={isSubmitting || isLoadingQuestions}
            className="flex-1"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving Review...
              </>
            ) : (
              'Complete Review'
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}