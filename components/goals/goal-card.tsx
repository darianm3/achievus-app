'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Goal, GoalStatus } from '@/types/goal';
import { 
  Trash2, Edit, CheckCircle, PauseCircle, XCircle, PlayCircle, 
  TrendingUp, TrendingDown, Target, Link2, Trophy, Activity,
  Calendar, MoreVertical
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';

interface GoalCardProps {
  goal: Goal;
  onUpdate: (id: string, status: GoalStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onEdit?: (goal: Goal) => void;
  onCheckIn?: (goal: Goal) => void;
  onLinkActivities?: (goal: Goal) => void;
  onConnectToMilestone?: (goal: Goal) => void;
}

export function GoalCard({ goal, onUpdate, onDelete, onEdit, onCheckIn, onLinkActivities, onConnectToMilestone }: GoalCardProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleStatusChange = async (status: GoalStatus) => {
    setIsLoading(true);
    try {
      await onUpdate(goal.id, status);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (confirm('Are you sure you want to delete this goal?')) {
      setIsLoading(true);
      try {
        await onDelete(goal.id);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const getCategoryColor = (category: string | null) => {
    const colors: Record<string, string> = {
      fitness: 'bg-blue-50 text-blue-700 border-blue-200',
      nutrition: 'bg-green-50 text-green-700 border-green-200',
      productivity: 'bg-purple-50 text-purple-700 border-purple-200',
      learning: 'bg-yellow-50 text-yellow-700 border-yellow-200',
      health: 'bg-red-50 text-red-700 border-red-200',
      finance: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      relationships: 'bg-pink-50 text-pink-700 border-pink-200',
      other: 'bg-gray-50 text-gray-700 border-gray-200'
    };
    return category ? colors[category] || colors.other : colors.other;
  };

  const getStatusBadge = (status: GoalStatus) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-100 text-green-700 border-green-200">Completed</Badge>;
      case 'paused':
        return <Badge className="bg-yellow-100 text-yellow-700 border-yellow-200">Paused</Badge>;
      case 'abandoned':
        return <Badge className="bg-red-100 text-red-700 border-red-200">Abandoned</Badge>;
      default:
        return null;
    }
  };

  const isInactive = goal.status !== 'active';

  return (
    <Card 
      className={`group transition-all hover:shadow-lg border-0 ${
        isInactive ? 'opacity-60' : ''
      }`}
      style={{
        background: isInactive 
          ? 'rgba(249, 250, 251, 0.9)' 
          : 'rgba(255, 255, 255, 0.9)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(255, 255, 255, 0.8)'
      }}
    >
      <CardContent className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            {/* Goal Text */}
            <h3 className="font-medium text-gray-900 mb-2 pr-2">
              {goal.goal_text}
            </h3>
            
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2">
              {getStatusBadge(goal.status)}
              
              {goal.category && (
                <Badge variant="outline" className={getCategoryColor(goal.category)}>
                  {goal.category}
                </Badge>
              )}
              
              {goal.frequency && (
                <Badge variant="outline" className="text-xs">
                  <Calendar className="w-3 h-3 mr-1" />
                  {goal.frequency}
                </Badge>
              )}
              
              {goal.goal_activities && goal.goal_activities.length > 0 && (
                <Badge variant="secondary" className="text-xs">
                  <Activity className="w-3 h-3 mr-1" />
                  {goal.goal_activities.length} activities
                </Badge>
              )}
            </div>
          </div>

          {/* Actions Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="sm"
                className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onEdit && (
                <DropdownMenuItem onClick={() => onEdit(goal)}>
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Goal
                </DropdownMenuItem>
              )}
              
              {onLinkActivities && (
                <DropdownMenuItem onClick={() => onLinkActivities(goal)}>
                  <Link2 className="w-4 h-4 mr-2" />
                  Link Activities
                </DropdownMenuItem>
              )}
              
              {onConnectToMilestone && (goal as any).goal_level !== 'milestone' && (
                <DropdownMenuItem onClick={() => onConnectToMilestone(goal)}>
                  <Trophy className="w-4 h-4 mr-2" />
                  Connect to Milestone
                </DropdownMenuItem>
              )}
              
              <DropdownMenuSeparator />
              
              <DropdownMenuItem 
                onClick={handleDelete}
                className="text-red-600 focus:text-red-600"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete Goal
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Target Info */}
        {(goal.target_value || goal.target_unit) && (
          <div className="flex items-center gap-2 mb-3 p-2 bg-gray-50 rounded-lg">
            {goal.goal_direction === 'minimize' ? (
              <TrendingDown className="w-4 h-4 text-orange-500" />
            ) : (
              <TrendingUp className="w-4 h-4 text-green-500" />
            )}
            <span className="text-sm text-gray-700">
              {goal.goal_direction === 'minimize' ? 'Target: ≤' : 'Target: ≥'} {goal.target_value} {goal.target_unit}
            </span>
          </div>
        )}

        {/* Motivation - Only show first line unless expanded */}
        {goal.motivation && (
          <div className="mb-3 p-3 bg-blue-50 rounded-lg border border-blue-100">
            <p className="text-xs text-blue-900 font-medium mb-1">Motivation</p>
            <p className="text-sm text-blue-800 line-clamp-2">{goal.motivation}</p>
          </div>
        )}

        {/* Action Buttons */}
        {goal.status === 'active' && (
          <div className="flex gap-2 mt-4">
            {goal.frequency === 'one-time' ? (
              <Button
                size="sm"
                onClick={() => handleStatusChange('completed')}
                disabled={isLoading}
                className="flex-1 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white border-0"
              >
                <CheckCircle className="w-4 h-4 mr-1" />
                Complete
              </Button>
            ) : (
              onCheckIn && (
                <Button
                  size="sm"
                  onClick={() => onCheckIn(goal)}
                  disabled={isLoading}
                  className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white border-0"
                >
                  <Target className="w-4 h-4 mr-1" />
                  Check In
                </Button>
              )
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleStatusChange('paused')}
              disabled={isLoading}
              className="border-gray-200"
            >
              <PauseCircle className="w-4 h-4" />
            </Button>
          </div>
        )}
        
        {goal.status === 'paused' && (
          <div className="flex gap-2 mt-4">
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleStatusChange('active')}
              disabled={isLoading}
              className="flex-1"
            >
              <PlayCircle className="w-4 h-4 mr-1" />
              Resume
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleStatusChange('abandoned')}
              disabled={isLoading}
              className="text-red-600 hover:text-red-700"
            >
              Abandon
            </Button>
          </div>
        )}
        
        {(goal.status === 'completed' || goal.status === 'abandoned') && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleStatusChange('active')}
            disabled={isLoading}
            className="w-full mt-4"
          >
            <PlayCircle className="w-4 h-4 mr-1" />
            Reactivate Goal
          </Button>
        )}
      </CardContent>
    </Card>
  );
}