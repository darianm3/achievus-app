'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { GoalForm } from '@/components/goals/goal-form';
import { GoalEditForm } from '@/components/goals/goal-edit-form';
import { GoalsList } from '@/components/goals/goals-list';
import { GoalActivityLinker } from '@/components/activities/goal-activity-linker';
import { MilestoneCreator } from '@/components/goals/milestone-creator';
import { GoalConnectionModal } from '@/components/goals/goal-connection-modal';
import { MilestoneReportCard } from '@/components/milestones/milestone-report-card';
import { Goal, CreateGoalInput, UpdateGoalInput, GoalStatus } from '@/types/goal';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Plus, Link2, Trophy, Target, TrendingUp, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { Toaster } from '@/components/ui/sonner';
import { PageLoadingSkeleton, GoalCardSkeleton } from '@/components/ui/loading-skeleton';

export default function GoalsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [milestones, setMilestones] = useState<any[]>([]);
  const [hierarchy, setHierarchy] = useState<any>({ hierarchy: [], stats: {} });
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [linkingGoal, setLinkingGoal] = useState<Goal | null>(null);
  const [connectingGoal, setConnectingGoal] = useState<Goal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('milestones');

  useEffect(() => {
    checkUser();
  }, []);

  const checkUser = async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      router.push('/login');
    } else {
      setUser(user);
      fetchGoals();
      fetchMilestones();
      fetchHierarchy();
    }
  };

  const fetchGoals = async () => {
    try {
      const response = await fetch('/api/goals');
      
      if (response.status === 401) {
        router.push('/login');
        return;
      }

      if (!response.ok) {
        throw new Error('Failed to fetch goals');
      }

      const data = await response.json();
      setGoals(data.goals || []);
    } catch (err) {
      setError('Failed to load goals');
      console.error('Error fetching goals:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMilestones = async () => {
    try {
      const response = await fetch('/api/goals/milestones');
      if (response.ok) {
        const data = await response.json();
        setMilestones(data.milestones || []);
      }
    } catch (err) {
      console.error('Error fetching milestones:', err);
    }
  };

  const fetchHierarchy = async () => {
    try {
      const response = await fetch('/api/goals/hierarchy');
      if (response.ok) {
        const data = await response.json();
        setHierarchy(data);
      }
    } catch (err) {
      console.error('Error fetching hierarchy:', err);
    }
  };

  const handleCreateGoal = async (goalData: CreateGoalInput) => {
    try {
      const response = await fetch('/api/goals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(goalData),
      });

      if (!response.ok) {
        throw new Error('Failed to create goal');
      }

      const data = await response.json();
      setGoals([data.goal, ...goals]);
      setShowForm(false);
    } catch (err) {
      setError('Failed to create goal');
      console.error('Error creating goal:', err);
    }
  };

  const handleUpdateGoalStatus = async (id: string, status: GoalStatus) => {
    try {
      const response = await fetch(`/api/goals/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) {
        throw new Error('Failed to update goal');
      }

      const data = await response.json();
      console.log('Updated goal:', data.goal);
      setGoals(prevGoals => prevGoals.map(g => g.id === id ? data.goal : g));
    } catch (err) {
      setError('Failed to update goal');
      console.error('Error updating goal:', err);
    }
  };

  const handleUpdateGoal = async (id: string, updates: UpdateGoalInput) => {
    try {
      const response = await fetch(`/api/goals/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        throw new Error('Failed to update goal');
      }

      const data = await response.json();
      setGoals(prevGoals => prevGoals.map(g => g.id === id ? data.goal : g));
      setEditingGoal(null);
    } catch (err) {
      setError('Failed to update goal');
      console.error('Error updating goal:', err);
    }
  };

  const handleDeleteGoal = async (id: string) => {
    try {
      const response = await fetch(`/api/goals/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete goal');
      }

      setGoals(goals.filter(g => g.id !== id));
    } catch (err) {
      setError('Failed to delete goal');
      console.error('Error deleting goal:', err);
    }
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="animate-pulse text-blue-600">Loading...</div>
      </div>
    );
  }

  const handleMilestoneCreated = (milestone: any) => {
    fetchMilestones();
    fetchHierarchy();
    fetchGoals();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen relative">
        <main className="container mx-auto px-4 py-4 lg:py-8 max-w-7xl">
          <PageLoadingSkeleton />
        </main>
      </div>
    );
  }

  return (
    <>
      <Toaster richColors position="top-center" />
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
        
        <main className="container mx-auto px-4 py-4 lg:py-8 max-w-7xl relative z-10">
          <div className="mb-6">
            {/* Mobile-optimized header */}
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 mb-6">
              <div>
                <h1 className="text-2xl lg:text-3xl font-bold" style={{
                  background: 'linear-gradient(135deg, #2196F3, #673AB7)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                  textShadow: '0 2px 10px rgba(33, 150, 243, 0.1)'
                }}>
                  Goals & Milestones
                </h1>
                <p className="text-sm lg:text-base text-gray-600 mt-1">
                  Track your progress through daily actions
                </p>
              </div>
              <div className="flex gap-2">
                {!showForm && (
                  <>
                    <Button 
                      onClick={() => setShowForm(true)} 
                      size="sm"
                      variant="glassPrimary"
                      className="flex-1 sm:flex-none"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      <span className="hidden sm:inline">New Goal</span>
                      <span className="sm:hidden">Goal</span>
                    </Button>
                    <MilestoneCreator 
                      onMilestoneCreated={handleMilestoneCreated}
                      existingGoals={goals}
                    />
                  </>
                )}
              </div>
            </div>

        {error && (
          <div className="px-4 py-3 rounded-xl mb-4" style={{
            background: 'rgba(239, 68, 68, 0.1)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(239, 68, 68, 0.2)',
            color: 'rgb(185, 28, 28)'
          }}>
            {error}
          </div>
        )}

        {showForm && (
          <div className="mb-6">
            <GoalForm
              onSubmit={handleCreateGoal}
              onCancel={() => setShowForm(false)}
            />
          </div>
        )}
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="grid w-full grid-cols-3 h-auto p-1" style={{
              background: 'rgba(255, 255, 255, 0.7)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              border: '1px solid rgba(255, 255, 255, 0.8)'
            }}>
              <TabsTrigger value="milestones" className="flex flex-col sm:flex-row items-center gap-1 py-2">
                <Trophy className="w-4 h-4" />
                <span className="text-xs sm:text-sm">Milestones</span>
              </TabsTrigger>
              <TabsTrigger value="goals" className="flex flex-col sm:flex-row items-center gap-1 py-2">
                <Target className="w-4 h-4" />
                <span className="text-xs sm:text-sm">Goals</span>
              </TabsTrigger>
              <TabsTrigger value="hierarchy" className="flex flex-col sm:flex-row items-center gap-1 py-2">
                <TrendingUp className="w-4 h-4" />
                <span className="text-xs sm:text-sm">Hierarchy</span>
              </TabsTrigger>
            </TabsList>

        <TabsContent value="milestones" className="space-y-4">
          {milestones.length === 0 ? (
            <Card>
              <CardContent className="text-center py-8">
                <Trophy className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <p className="text-gray-600 mb-4">No milestones yet</p>
                <p className="text-sm text-gray-500">Create your first long-term milestone to get started</p>
              </CardContent>
            </Card>
          ) : (
            milestones.map((milestone) => (
              <MilestoneReportCard 
                key={milestone.id} 
                milestone={milestone}
                onReportGenerated={() => fetchMilestones()}
              />
            ))
          )}
        </TabsContent>

        <TabsContent value="goals">
          <GoalsList
            goals={goals}
            onUpdate={handleUpdateGoalStatus}
            onDelete={handleDeleteGoal}
            onEdit={(goal) => setEditingGoal(goal)}
            onLinkActivities={(goal) => setLinkingGoal(goal)}
            onConnectToMilestone={(goal) => setConnectingGoal(goal)}
          />
        </TabsContent>

            <TabsContent value="hierarchy" className="space-y-4">
              {hierarchy.stats && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Overview</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-blue-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-600">Milestones</p>
                        <p className="text-xl font-bold text-blue-600">{hierarchy.stats.total_milestones || 0}</p>
                      </div>
                      <div className="bg-purple-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-600">Total Goals</p>
                        <p className="text-xl font-bold text-purple-600">{hierarchy.stats.total_goals || 0}</p>
                      </div>
                      <div className="bg-green-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-600">Active Today</p>
                        <p className="text-xl font-bold text-green-600">{hierarchy.stats.active_today || 0}</p>
                      </div>
                      <div className="bg-orange-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-600">Avg Progress</p>
                        <p className="text-xl font-bold text-orange-600">{Math.round(hierarchy.stats.average_progress || 0)}%</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
          
          {hierarchy.hierarchy?.map((node: any) => (
            <Card key={node.goal.id}>
              <CardHeader>
                <div className="flex items-center gap-2">
                  {node.goal.goal_level === 'milestone' && <Trophy className="w-5 h-5 text-yellow-500" />}
                  <CardTitle className="text-lg">{node.goal.goal_text}</CardTitle>
                  <Badge>{node.goal.goal_level || 'goal'}</Badge>
                </div>
              </CardHeader>
              {node.children.length > 0 && (
                <CardContent>
                  <div className="ml-4 space-y-2 border-l-2 border-gray-200 pl-4">
                    {node.children.map((child: any) => (
                      <div key={child.goal.id} className="flex justify-between items-center">
                        <span className="text-sm">{child.goal.goal_text}</span>
                        <div className="flex items-center gap-2">
                          <Progress value={child.progress.percentage} className="w-20 h-2" />
                          <span className="text-xs text-gray-500">{Math.round(child.progress.percentage)}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>
          ))}
        </TabsContent>
          </Tabs>

          {editingGoal && (
            <GoalEditForm
              key={editingGoal.id}
              goal={editingGoal}
              onSubmit={handleUpdateGoal}
              onCancel={() => setEditingGoal(null)}
            />
          )}

          {linkingGoal && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-lg p-4 sm:p-6 max-w-2xl w-full max-h-[90vh] sm:max-h-[80vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg sm:text-xl font-semibold">Link Activities</h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setLinkingGoal(null)}
                  >
                    ✕
                  </Button>
                </div>
                <GoalActivityLinker
                  goalId={linkingGoal.id}
                  goalText={linkingGoal.goal_text}
                  goalDirection={linkingGoal.goal_direction || undefined}
                  onLinksUpdated={() => {
                    setLinkingGoal(null);
                    fetchGoals();
                  }}
                />
              </div>
            </div>
          )}

          {connectingGoal && (
            <GoalConnectionModal
              open={!!connectingGoal}
              onOpenChange={(open) => !open && setConnectingGoal(null)}
              goal={connectingGoal}
              milestones={milestones}
              onConnectionsUpdated={() => {
                fetchMilestones();
                fetchHierarchy();
              }}
            />
          )}
        </main>
      </div>
    </>
  );
}