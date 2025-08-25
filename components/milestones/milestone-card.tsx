'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Trophy, Heart, Calendar, Target, TrendingUp, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { Goal, HealthStatus } from '@/types/goals';
import { getHealthStatusColor, getHealthStatusIcon } from '@/lib/milestone-health';

interface MilestoneCardProps {
  milestone: Goal;
  onClick?: () => void;
}

function HealthBadge({ status }: { status: HealthStatus }) {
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

function ProgressBadge({ percentage }: { percentage: number }) {
  const getColor = () => {
    if (percentage >= 75) return 'text-green-800 bg-green-100 border-green-200';
    if (percentage >= 50) return 'text-yellow-800 bg-yellow-100 border-yellow-200';
    if (percentage >= 25) return 'text-orange-800 bg-orange-100 border-orange-200';
    return 'text-red-800 bg-red-100 border-red-200';
  };

  return (
    <Badge variant="outline" className={`${getColor()} font-semibold`}>
      <TrendingUp className="w-3 h-3 mr-1" />
      {percentage}% Complete
    </Badge>
  );
}

export function MilestoneCard({ milestone, onClick }: MilestoneCardProps) {
  const isIdentity = milestone.milestone_type === 'identity';
  const hasReview = isIdentity && milestone.review_cadence !== 'none';
  const currentProgress = milestone.current_progress || 0;
  const healthStatus = milestone.current_health_status || 'off-track';

  const getDaysUntilTarget = () => {
    if (!milestone.target_date) return null;
    const today = new Date();
    const target = new Date(milestone.target_date);
    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const daysRemaining = getDaysUntilTarget();

  return (
    <Card 
      className={`transition-all hover:shadow-lg cursor-pointer ${
        isIdentity ? 'border-purple-200 bg-gradient-to-br from-purple-50 to-indigo-50' : 
        'border-yellow-200 bg-gradient-to-br from-yellow-50 to-orange-50'
      }`}
      onClick={onClick}
    >
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            {isIdentity ? (
              <Heart className="w-5 h-5 text-purple-600" />
            ) : (
              <Trophy className="w-5 h-5 text-yellow-600" />
            )}
            <div>
              <CardTitle className="text-lg">{milestone.goal_text}</CardTitle>
              <CardDescription className="mt-1">
                {isIdentity ? 'Identity Milestone' : 'Achievement Milestone'}
              </CardDescription>
            </div>
          </div>
          
          {isIdentity ? (
            <HealthBadge status={healthStatus} />
          ) : (
            <ProgressBadge percentage={Math.round(currentProgress * 100)} />
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Motivation */}
        {milestone.motivation && (
          <div className="text-sm text-gray-600 italic bg-white/50 p-3 rounded">
            "{milestone.motivation}"
          </div>
        )}

        {/* Progress Bar for Achievement Milestones */}
        {!isIdentity && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Progress</span>
              <span className="font-semibold">{Math.round(currentProgress * 100)}%</span>
            </div>
            <Progress value={currentProgress * 100} className="h-2" />
          </div>
        )}

        {/* Target Date for Achievement Milestones */}
        {!isIdentity && milestone.target_date && (
          <div className="flex items-center gap-2 text-sm">
            <Calendar className="w-4 h-4 text-gray-500" />
            <span className="text-gray-600">
              Target: {format(new Date(milestone.target_date), 'MMM d, yyyy')}
            </span>
            {daysRemaining !== null && (
              <Badge variant={daysRemaining <= 7 ? 'destructive' : 'secondary'} className="ml-auto">
                {daysRemaining > 0 ? `${daysRemaining} days left` : 
                 daysRemaining === 0 ? 'Due today' : 
                 `${Math.abs(daysRemaining)} days overdue`}
              </Badge>
            )}
          </div>
        )}

        {/* Next Review Date for Identity Milestones */}
        {isIdentity && hasReview && milestone.next_review_date && (
          <div className="flex items-center justify-between p-3 bg-white/70 rounded">
            <div className="flex items-center gap-2 text-sm">
              <AlertCircle className="w-4 h-4 text-purple-600" />
              <span className="text-gray-700">Next {milestone.review_cadence} review</span>
            </div>
            <span className="text-sm font-medium">
              {format(new Date(milestone.next_review_date), 'EEE, MMM d')}
            </span>
          </div>
        )}

        {/* Linked Goals Count */}
        {milestone.child_goals && milestone.child_goals.length > 0 && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">Linked Goals</span>
            <Badge variant="secondary">{milestone.child_goals.length} goals</Badge>
          </div>
        )}

        {/* Status for non-active milestones */}
        {milestone.status !== 'active' && (
          <Badge 
            variant="outline" 
            className={
              milestone.status === 'completed' ? 'bg-green-100 text-green-800' :
              milestone.status === 'paused' ? 'bg-yellow-100 text-yellow-800' :
              'bg-red-100 text-red-800'
            }
          >
            {milestone.status ? milestone.status.charAt(0).toUpperCase() + milestone.status.slice(1) : 'Active'}
          </Badge>
        )}
      </CardContent>
    </Card>
  );
}