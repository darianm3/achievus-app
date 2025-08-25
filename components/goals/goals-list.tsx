'use client';

import { useState } from 'react';
import { Goal, GoalStatus } from '@/types/goal';
import { GoalCard } from './goal-card';
import { MilestoneEditDialog } from './milestone-edit-dialog';
import { Trophy, Target, AlertCircle, Edit2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface GoalsListProps {
  goals: Goal[];
  onUpdate: (id: string, status: GoalStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onEdit?: (goal: Goal) => void;
  onLinkActivities?: (goal: Goal) => void;
  onConnectToMilestone?: (goal: Goal) => void;
  onMilestoneUpdate?: (milestone: any) => void;
}

export function GoalsList({ goals, onUpdate, onDelete, onEdit, onLinkActivities, onConnectToMilestone, onMilestoneUpdate }: GoalsListProps) {
  const [editingMilestone, setEditingMilestone] = useState<any>(null);
  
  // Separate milestones and regular goals
  const milestones = goals.filter(g => (g as any).goal_level === 'milestone');
  const regularGoals = goals.filter(g => (g as any).goal_level !== 'milestone');
  
  // Further categorize regular goals
  const activeGoals = regularGoals.filter(g => g.status === 'active');
  const pausedGoals = regularGoals.filter(g => g.status === 'paused');
  const abandonedGoals = regularGoals.filter(g => g.status === 'abandoned');
  const completedGoals = regularGoals.filter(g => g.status === 'completed');
  
  // Categorize milestones
  const activeMilestones = milestones.filter(m => m.status === 'active');
  const completedMilestones = milestones.filter(m => m.status === 'completed');

  const handleMilestoneUpdate = (updatedMilestone: any) => {
    onMilestoneUpdate?.(updatedMilestone);
    setEditingMilestone(null);
  };

  if (goals.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="text-center py-12">
          <Target className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <p className="text-gray-500 mb-2">No goals yet</p>
          <p className="text-sm text-gray-400">Create your first goal to get started!</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      {/* Milestones Section */}
      {milestones.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b">
            <Trophy className="w-5 h-5 text-yellow-500" />
            <h3 className="text-xl font-bold">Milestones</h3>
            <span className="text-sm text-gray-500">({milestones.length})</span>
          </div>
          
          {activeMilestones.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              {activeMilestones.map(milestone => (
                <Card key={milestone.id} className="border-yellow-200 bg-gradient-to-br from-yellow-50 to-orange-50">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <Trophy className="w-5 h-5 text-yellow-600" />
                        <CardTitle className="text-lg">{milestone.goal_text}</CardTitle>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => setEditingMilestone(milestone)}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-600 hover:text-red-700"
                          onClick={() => onDelete(milestone.id)}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {milestone.motivation && (
                      <p className="text-sm text-gray-600 italic mb-3">"{milestone.motivation}"</p>
                    )}
                    {(milestone as any).target_date && (
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span>Target: {new Date((milestone as any).target_date).toLocaleDateString()}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          
          {completedMilestones.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-green-600 mb-2">Completed Milestones</h4>
              <div className="grid gap-4 md:grid-cols-2 opacity-75">
                {completedMilestones.map(milestone => (
                  <Card key={milestone.id} className="border-green-200 bg-green-50">
                    <CardContent className="py-4">
                      <div className="flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-green-600" />
                        <span className="line-through text-gray-600">{milestone.goal_text}</span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* Regular Goals Section */}
      <div className="space-y-6">
        <div className="flex items-center gap-2 pb-2 border-b">
          <Target className="w-5 h-5 text-blue-500" />
          <h3 className="text-xl font-bold">Goals</h3>
          <span className="text-sm text-gray-500">({regularGoals.length})</span>
        </div>
        
      {activeGoals.length > 0 && (
        <div>
          <h4 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            Active Goals
          </h4>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {activeGoals.map(goal => (
              <GoalCard
                key={`${goal.id}-${goal.status}`}
                goal={goal}
                onUpdate={onUpdate}
                onDelete={onDelete}
                onEdit={onEdit}
                onLinkActivities={onLinkActivities}
                onConnectToMilestone={onConnectToMilestone}
              />
            ))}
          </div>
        </div>
      )}

      {pausedGoals.length > 0 && (
        <div>
          <h4 className="text-lg font-semibold mb-3 text-yellow-600 flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            Paused Goals
          </h4>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {pausedGoals.map(goal => (
              <GoalCard
                key={`${goal.id}-${goal.status}`}
                goal={goal}
                onUpdate={onUpdate}
                onDelete={onDelete}
                onEdit={onEdit}
                onLinkActivities={onLinkActivities}
                onConnectToMilestone={onConnectToMilestone}
              />
            ))}
          </div>
        </div>
      )}

      {abandonedGoals.length > 0 && (
        <div>
          <h4 className="text-lg font-semibold mb-3 text-red-600">Abandoned Goals</h4>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {abandonedGoals.map(goal => (
              <GoalCard
                key={`${goal.id}-${goal.status}`}
                goal={goal}
                onUpdate={onUpdate}
                onDelete={onDelete}
                onEdit={onEdit}
                onLinkActivities={onLinkActivities}
                onConnectToMilestone={onConnectToMilestone}
              />
            ))}
          </div>
        </div>
      )}

      {completedGoals.length > 0 && (
        <div>
          <h4 className="text-lg font-semibold mb-3 text-green-600">Completed Goals</h4>
          <p className="text-sm text-gray-500 mb-3">One-time goals you've achieved</p>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {completedGoals.map(goal => (
              <GoalCard
                key={`${goal.id}-${goal.status}`}
                goal={goal}
                onUpdate={onUpdate}
                onDelete={onDelete}
                onEdit={onEdit}
                onLinkActivities={onLinkActivities}
                onConnectToMilestone={onConnectToMilestone}
              />
            ))}
          </div>
        </div>
      )}
      </div>
      
      {/* Milestone Edit Dialog */}
      {editingMilestone && (
        <MilestoneEditDialog
          milestone={editingMilestone}
          open={!!editingMilestone}
          onOpenChange={(open) => !open && setEditingMilestone(null)}
          onUpdate={handleMilestoneUpdate}
          existingGoals={goals}
        />
      )}
    </div>
  );
}