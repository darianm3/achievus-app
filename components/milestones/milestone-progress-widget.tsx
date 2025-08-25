'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Trophy, TrendingUp, Calendar, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { format, differenceInDays } from 'date-fns';

interface MilestoneProgressWidgetProps {
  compact?: boolean;
}

export function MilestoneProgressWidget({ compact = false }: MilestoneProgressWidgetProps) {
  const [milestones, setMilestones] = useState<any[]>([]);
  const [todayImpact, setTodayImpact] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMilestoneData();
  }, []);

  const fetchMilestoneData = async () => {
    try {
      // Fetch milestones
      const milestonesRes = await fetch('/api/goals/milestones');
      if (milestonesRes.ok) {
        const data = await milestonesRes.json();
        setMilestones(data.milestones || []);
      }

      // Fetch today's impact
      const impactRes = await fetch('/api/progress/impact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      if (impactRes.ok) {
        const data = await impactRes.json();
        setTodayImpact(data.impacts || []);
      }
    } catch (error) {
      console.error('Error fetching milestone data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-6">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-2 bg-gray-200 rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (milestones.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Trophy className="w-5 h-5 text-yellow-500" />
            Long-term Milestones
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-600 mb-3">
            Set ambitious long-term goals to work toward
          </p>
          <Link href="/goals">
            <Badge variant="outline" className="cursor-pointer hover:bg-gray-50">
              Create your first milestone →
            </Badge>
          </Link>
        </CardContent>
      </Card>
    );
  }

  // Get top 3 milestones for compact view
  const displayMilestones = compact ? milestones.slice(0, 3) : milestones;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg flex items-center gap-2">
            <Trophy className="w-5 h-5 text-yellow-500" />
            Long-term Milestones
          </CardTitle>
          <Link href="/goals?tab=milestones">
            <Badge variant="outline" className="cursor-pointer hover:bg-gray-50">
              View all
              <ChevronRight className="w-3 h-3 ml-1" />
            </Badge>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {displayMilestones.map((milestone) => {
          const impact = todayImpact.find(i => i.milestone_id === milestone.id);
          const daysRemaining = milestone.target_date 
            ? differenceInDays(new Date(milestone.target_date), new Date())
            : null;
          
          return (
            <div key={milestone.id} className="space-y-2">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <p className="font-medium text-sm">{milestone.goal_text}</p>
                  {daysRemaining !== null && daysRemaining > 0 && (
                    <p className="text-xs text-gray-500 mt-1">
                      <Calendar className="w-3 h-3 inline mr-1" />
                      {daysRemaining} days remaining
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">
                    {Math.round(milestone.current_progress || 0)}%
                  </p>
                  {impact && impact.progress_delta !== 0 && (
                    <p className={`text-xs ${impact.progress_delta > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {impact.progress_delta > 0 ? '+' : ''}{impact.progress_delta.toFixed(1)}% today
                    </p>
                  )}
                </div>
              </div>
              <Progress value={milestone.current_progress || 0} className="h-2" />
              
              {milestone.trend && (
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-3 h-3 text-gray-400" />
                  <Badge 
                    variant={
                      milestone.trend === 'improving' ? 'default' : 
                      milestone.trend === 'stable' ? 'secondary' : 'destructive'
                    }
                    className="text-xs"
                  >
                    {milestone.trend}
                  </Badge>
                  {impact?.on_track !== undefined && (
                    <span className="text-xs text-gray-500">
                      {impact.on_track ? '✓ On track' : '⚠️ Behind schedule'}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Today's Impact Summary */}
        {todayImpact.length > 0 && todayImpact.some(i => i.activities_contributed > 0) && (
          <div className="pt-3 border-t">
            <p className="text-xs text-gray-600 mb-1">Today's impact:</p>
            <div className="flex flex-wrap gap-2">
              {todayImpact
                .filter(i => i.activities_contributed > 0)
                .map(impact => (
                  <Badge key={impact.milestone_id} variant="outline" className="text-xs">
                    {impact.activities_contributed} activities → {impact.milestone_name}
                  </Badge>
                ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}