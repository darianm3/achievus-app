'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Trophy, Target, TrendingUp, AlertCircle, CheckCircle2 } from 'lucide-react';

interface MilestoneImpactSummaryProps {
  selectedGoalIds?: string[];
  showMotivation?: boolean;
}

export function MilestoneImpactSummary({ 
  selectedGoalIds = [], 
  showMotivation = true 
}: MilestoneImpactSummaryProps) {
  const [impacts, setImpacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedGoalIds.length > 0) {
      calculateImpact();
    }
  }, [selectedGoalIds]);

  const calculateImpact = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/progress/impact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal_ids: selectedGoalIds
        })
      });

      if (response.ok) {
        const data = await response.json();
        setImpacts(data.impacts || []);
      }
    } catch (error) {
      console.error('Error calculating impact:', error);
    } finally {
      setLoading(false);
    }
  };

  if (selectedGoalIds.length === 0) {
    return null;
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="py-6">
          <div className="animate-pulse space-y-2">
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const impactedMilestones = impacts.filter(i => i.goals_contributed > 0);

  if (impactedMilestones.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Trophy className="w-5 h-5 text-yellow-500" />
          Milestone Impact
        </CardTitle>
        <CardDescription>
          Completing these goals will contribute to your long-term milestones
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {impactedMilestones.map((impact) => (
          <div key={impact.milestone_id} className="space-y-2">
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <p className="font-medium text-sm">{impact.milestone_name}</p>
                {impact.days_remaining !== null && impact.days_remaining > 0 && (
                  <p className="text-xs text-gray-500">
                    {impact.days_remaining} days until target date
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {impact.on_track ? (
                  <Badge variant="default" className="text-xs">
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                    On track
                  </Badge>
                ) : (
                  <Badge variant="destructive" className="text-xs">
                    <AlertCircle className="w-3 h-3 mr-1" />
                    Behind
                  </Badge>
                )}
              </div>
            </div>
            
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-gray-600">
                <span>Expected progress</span>
                <span>{Math.round(impact.expected_progress)}%</span>
              </div>
              <div className="flex justify-between text-xs font-medium">
                <span>Current progress</span>
                <span>{Math.round(impact.current_progress)}%</span>
              </div>
              <Progress value={impact.current_progress} className="h-2" />
            </div>

            {impact.goals_contributed > 0 && (
              <p className="text-xs text-green-600">
                <Target className="w-3 h-3 inline mr-1" />
                {impact.goals_contributed} selected goal{impact.goals_contributed > 1 ? 's' : ''} will help achieve this
              </p>
            )}
          </div>
        ))}

        {showMotivation && impactedMilestones.length > 0 && (
          <div className="pt-3 border-t">
            <div className="bg-blue-50 rounded-lg p-3">
              <p className="text-sm text-blue-900 font-medium mb-1">
                💪 Tomorrow's Impact
              </p>
              <p className="text-xs text-blue-700">
                Completing these goals moves you closer to {impactedMilestones.length} milestone{impactedMilestones.length > 1 ? 's' : ''}. 
                {impactedMilestones.some(i => !i.on_track) && 
                  " Focus on the ones marked 'Behind' to get back on track!"
                }
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}