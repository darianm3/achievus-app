'use client';

import { useState, useEffect } from 'react';
import { MilestoneReviewMock } from '@/components/milestones/milestone-review-mock';
import { Goal, ReflectionResponse } from '@/types/goals';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { calculateMilestoneHealth, getHealthStatusIcon } from '@/lib/milestone-health';

// Mock data for testing different scenarios
const mockMilestones: Record<string, { milestone: Goal; linkedGoals: Goal[] }> = {
  'on-track': {
    milestone: {
      id: 'milestone-1',
      user_id: 'test-user',
      goal_text: 'Be a good parent',
      motivation: 'To be a positive role model and provide a loving, supportive environment for my children',
      goal_level: 'milestone',
      milestone_type: 'identity',
      review_cadence: 'weekly',
      status: 'active' as const,
      created_at: '2024-01-01',
      updated_at: '2024-01-01',
      next_review_date: new Date().toISOString().split('T')[0],
      success_criteria: {
        goal_weights: {
          'goal-1': 2,
          'goal-2': 1,
          'goal-3': 1
        }
      }
    },
    linkedGoals: [
      {
        id: 'goal-1',
        user_id: 'test-user',
        goal_text: 'Read to kids every night',
        motivation: 'To foster a love of reading and quality bedtime routine',
        goal_level: 'goal',
        frequency: 'daily',
        status: 'active' as const,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
        parent_goal_id: 'milestone-1',
        previous_attempts: null,
        category: null
      },
      {
        id: 'goal-2',
        user_id: 'test-user',
        goal_text: 'Family dinner without phones',
        motivation: 'To create meaningful family connections',
        goal_level: 'goal',
        frequency: 'daily',
        status: 'active' as const,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
        parent_goal_id: 'milestone-1',
        target_value: 4,
        // daily_progress: [true, true, false, true, true, true, false]
      },
      {
        id: 'goal-3',
        user_id: 'test-user',
        goal_text: 'One-on-one time with each child',
        motivation: 'To build individual relationships with each child',
        goal_level: 'goal',
        frequency: 'weekly',
        status: 'active' as const,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
        parent_goal_id: 'milestone-1',
        target_value: 1,
        // daily_progress: [true]
      }
    ]
  },
  'at-risk': {
    milestone: {
      id: 'milestone-2',
      user_id: 'test-user',
      goal_text: 'Be financially responsible',
      motivation: 'To achieve financial security and freedom for my family',
      goal_level: 'milestone',
      milestone_type: 'identity',
      review_cadence: 'weekly',
      status: 'active' as const,
      created_at: '2024-01-01',
      updated_at: '2024-01-01',
      next_review_date: new Date().toISOString().split('T')[0],
      success_criteria: {
        goal_weights: {
          'goal-4': 1,
          'goal-5': 2,
          'goal-6': 1
        }
      }
    },
    linkedGoals: [
      {
        id: 'goal-4',
        user_id: 'test-user',
        goal_text: 'Track spending daily',
        motivation: 'To maintain awareness of financial habits',
        goal_level: 'goal',
        frequency: 'daily',
        status: 'active' as const,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
        parent_goal_id: 'milestone-2',
        target_value: 2,
        // daily_progress: [true, false, false, true, true, false, false]
      },
      {
        id: 'goal-5',
        user_id: 'test-user',
        goal_text: 'Review budget weekly',
        motivation: 'To stay on track with financial goals',
        goal_level: 'goal',
        frequency: 'weekly',
        status: 'active' as const,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
        parent_goal_id: 'milestone-2',
        target_value: 0,
        // daily_progress: [false]
      },
      {
        id: 'goal-6',
        user_id: 'test-user',
        goal_text: 'Save 10% of income',
        motivation: 'To build emergency fund and future security',
        goal_level: 'goal',
        frequency: 'weekly',
        status: 'active' as const,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
        parent_goal_id: 'milestone-2',
        target_value: 1,
        // daily_progress: [true]
      }
    ]
  },
  'off-track': {
    milestone: {
      id: 'milestone-3',
      user_id: 'test-user',
      goal_text: 'Be a thoughtful partner',
      motivation: 'To build a loving, supportive relationship based on mutual respect',
      goal_level: 'milestone',
      milestone_type: 'identity',
      review_cadence: 'weekly',
      status: 'active' as const,
      created_at: '2024-01-01',
      updated_at: '2024-01-01',
      next_review_date: new Date().toISOString().split('T')[0],
      success_criteria: {}
    },
    linkedGoals: [
      {
        id: 'goal-7',
        user_id: 'test-user',
        goal_text: 'Daily check-in conversation',
        motivation: 'To maintain emotional connection',
        goal_level: 'goal',
        frequency: 'daily',
        status: 'active' as const,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
        parent_goal_id: 'milestone-3',
        target_value: 0,
        // daily_progress: [false, false, true, false, false, false, false]
      },
      {
        id: 'goal-8',
        user_id: 'test-user',
        goal_text: 'Weekly date night',
        motivation: 'To nurture romantic relationship',
        goal_level: 'goal',
        frequency: 'weekly',
        status: 'active' as const,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
        parent_goal_id: 'milestone-3',
        target_value: 0,
        // daily_progress: [false]
      },
      {
        id: 'goal-9',
        user_id: 'test-user',
        goal_text: 'Surprise gesture of appreciation',
        motivation: 'To show gratitude and love',
        goal_level: 'goal',
        frequency: 'weekly',
        status: 'active' as const,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
        parent_goal_id: 'milestone-3',
        target_value: 0,
        // daily_progress: [false]
      }
    ]
  }
};

export default function TestMilestoneReviewPage() {
  const [selectedScenario, setSelectedScenario] = useState<'on-track' | 'at-risk' | 'off-track'>('on-track');
  const [submittedReviews, setSubmittedReviews] = useState<{
    [key: string]: {
      responses: ReflectionResponse[];
      healthScore: any;
      timestamp: string;
    }
  }>({});
  const [showReviewFlow, setShowReviewFlow] = useState(false);
  const [apiTestResults, setApiTestResults] = useState<any>({});
  const [isTestingAPI, setIsTestingAPI] = useState(false);

  const currentMilestone = mockMilestones[selectedScenario];

  const handleSubmitReview = async (responses: ReflectionResponse[]) => {
    const healthScore = calculateMilestoneHealth(
      currentMilestone.linkedGoals.map(goal => ({
        goal,
        weight: currentMilestone.milestone.success_criteria?.goal_weights?.[goal.id] || 1,
        periodPerformance: {
          completed: 5, // Mock data
          required: 7
        }
      }))
    );

    setSubmittedReviews(prev => ({
      ...prev,
      [selectedScenario]: {
        responses,
        healthScore,
        timestamp: new Date().toISOString()
      }
    }));

    setShowReviewFlow(false);
    
    // Log for debugging
    console.log('Review submitted:', {
      scenario: selectedScenario,
      responses,
      healthScore,
      milestone: currentMilestone.milestone,
      linkedGoals: currentMilestone.linkedGoals
    });
  };

  const testAPIEndpoints = async () => {
    setIsTestingAPI(true);
    const results: any = {};

    try {
      // Test 1: Get milestones due for review
      const reviewsResponse = await fetch('/api/milestones/reviews');
      results.reviewsEndpoint = {
        status: reviewsResponse.status,
        ok: reviewsResponse.ok,
        data: reviewsResponse.ok ? await reviewsResponse.json() : null
      };
    } catch (error) {
      results.reviewsEndpoint = { error: error instanceof Error ? error.message : String(error) };
    }

    try {
      // Test 2: Generate questions
      const questionsResponse = await fetch('/api/milestones/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          milestone: currentMilestone.milestone,
          linkedGoals: currentMilestone.linkedGoals,
          healthScore: calculateMilestoneHealth(
            currentMilestone.linkedGoals.map(goal => ({
              goal,
              weight: 1,
              periodPerformance: {
                completed: 5, // Mock data
                required: 7
              }
            }))
          )
        })
      });
      const questionsData = questionsResponse.ok ? await questionsResponse.json() : null;
      results.questionsEndpoint = {
        status: questionsResponse.status,
        ok: questionsResponse.ok,
        data: questionsData,
        generatedQuestions: questionsData?.questions || []
      };
    } catch (error) {
      results.questionsEndpoint = { error: error instanceof Error ? error.message : String(error) };
    }

    setApiTestResults(results);
    setIsTestingAPI(false);
  };

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold mb-2">Milestone Review Test Page</h1>
          <p className="text-gray-600">Test Phase 4: Daily Check-ins and Milestone Reviews</p>
        </div>

        <Alert>
          <AlertDescription>
            This page allows you to test the milestone review flow without waiting for weekly reflection time.
            Select different scenarios to test various health status conditions.
          </AlertDescription>
        </Alert>

        <Tabs value={selectedScenario} onValueChange={(v) => setSelectedScenario(v as any)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="on-track">
              {getHealthStatusIcon('on-track')} On-Track Parent
            </TabsTrigger>
            <TabsTrigger value="at-risk">
              {getHealthStatusIcon('at-risk')} At-Risk Finance
            </TabsTrigger>
            <TabsTrigger value="off-track">
              {getHealthStatusIcon('off-track')} Off-Track Partner
            </TabsTrigger>
          </TabsList>

          <TabsContent value={selectedScenario} className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Scenario Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="font-semibold mb-2">Milestone: {currentMilestone.milestone.goal_text}</h3>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-500">Type:</span>{' '}
                      <Badge variant="outline">{currentMilestone.milestone.milestone_type}</Badge>
                    </div>
                    <div>
                      <span className="text-gray-500">Review Cadence:</span>{' '}
                      <Badge variant="outline">{currentMilestone.milestone.review_cadence}</Badge>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Linked Goals Performance:</h4>
                  <div className="space-y-2">
                    {currentMilestone.linkedGoals.map(goal => {
                      const completed = 5; // Mock data
                      const total = 7;
                      const percentage = total > 0 ? (completed / total * 100).toFixed(0) : 0;
                      
                      return (
                        <div key={goal.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          <div>
                            <p className="font-medium text-sm">{goal.goal_text}</p>
                            <p className="text-xs text-gray-500">{goal.frequency}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium">{completed}/{total} completed</p>
                            <p className="text-xs text-gray-500">{percentage}%</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex gap-4">
                  <Button onClick={() => setShowReviewFlow(true)}>
                    Start Review Flow
                  </Button>
                  <Button variant="outline" onClick={testAPIEndpoints} disabled={isTestingAPI}>
                    {isTestingAPI ? 'Testing...' : 'Test API Endpoints'}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {showReviewFlow && (
              <MilestoneReviewMock
                milestone={currentMilestone.milestone}
                linkedGoals={currentMilestone.linkedGoals}
                onSubmit={handleSubmitReview}
                onSkip={() => setShowReviewFlow(false)}
              />
            )}

            {submittedReviews[selectedScenario] && (
              <Card>
                <CardHeader>
                  <CardTitle>Submitted Review</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Badge className={`${
                      submittedReviews[selectedScenario].healthScore.status === 'on-track' ? 'bg-green-100 text-green-800' :
                      submittedReviews[selectedScenario].healthScore.status === 'at-risk' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      Health Status: {submittedReviews[selectedScenario].healthScore.status}
                    </Badge>
                    <p className="text-sm text-gray-500 mt-1">
                      Score: {(submittedReviews[selectedScenario].healthScore.score * 100).toFixed(0)}%
                    </p>
                  </div>

                  <div>
                    <h4 className="font-medium mb-2">Reflection Responses:</h4>
                    <div className="space-y-2">
                      {submittedReviews[selectedScenario].responses.map((response, idx) => (
                        <div key={idx} className="p-3 bg-gray-50 rounded">
                          <p className="text-sm font-medium text-gray-700">{response.prompt}</p>
                          <p className="text-sm mt-1">{response.response}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <p className="text-xs text-gray-500">
                    Submitted at: {new Date(submittedReviews[selectedScenario].timestamp).toLocaleString()}
                  </p>
                </CardContent>
              </Card>
            )}

            {Object.keys(apiTestResults).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>API Test Results</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="font-semibold mb-2">Generated Questions:</h4>
                    {apiTestResults.questionsEndpoint?.generatedQuestions?.length > 0 ? (
                      <ol className="list-decimal list-inside space-y-2">
                        {apiTestResults.questionsEndpoint.generatedQuestions.map((q: string, idx: number) => (
                          <li key={idx} className="text-sm p-2 bg-blue-50 rounded">
                            {q}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-sm text-gray-500">No questions generated</p>
                    )}
                  </div>
                  
                  <div>
                    <h4 className="font-semibold mb-2">Full API Response:</h4>
                    <pre className="text-xs overflow-auto bg-gray-50 p-3 rounded">
                      {JSON.stringify(apiTestResults, null, 2)}
                    </pre>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}