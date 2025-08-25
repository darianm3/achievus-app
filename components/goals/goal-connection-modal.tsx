'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Link2, Unlink, Trophy, Target } from 'lucide-react';
import { cn } from '@/lib/utils';

interface GoalConnectionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal?: any;
  milestones?: any[];
  onConnectionsUpdated?: () => void;
}

export function GoalConnectionModal({
  open,
  onOpenChange,
  goal,
  milestones = [],
  onConnectionsUpdated
}: GoalConnectionModalProps) {
  const [loading, setLoading] = useState(false);
  const [connectedMilestones, setConnectedMilestones] = useState<string[]>([]);
  const [pendingConnections, setPendingConnections] = useState<{
    add: string[];
    remove: string[];
  }>({ add: [], remove: [] });

  useEffect(() => {
    if (goal && open) {
      fetchCurrentConnections();
    }
  }, [goal, open]);

  const fetchCurrentConnections = async () => {
    if (!goal) return;
    
    try {
      const response = await fetch(`/api/goals/${goal.id}/connections`);
      if (response.ok) {
        const data = await response.json();
        const milestoneIds = data.connections
          ?.filter((c: any) => c.parent_goal?.goal_level === 'milestone')
          ?.map((c: any) => c.parent_goal_id) || [];
        setConnectedMilestones(milestoneIds);
      }
    } catch (error) {
      console.error('Error fetching connections:', error);
    }
  };

  const toggleMilestone = (milestoneId: string) => {
    const isCurrentlyConnected = connectedMilestones.includes(milestoneId);
    const isPendingAdd = pendingConnections.add.includes(milestoneId);
    const isPendingRemove = pendingConnections.remove.includes(milestoneId);

    if (isCurrentlyConnected) {
      if (isPendingRemove) {
        // Cancel the removal
        setPendingConnections(prev => ({
          ...prev,
          remove: prev.remove.filter(id => id !== milestoneId)
        }));
      } else {
        // Mark for removal
        setPendingConnections(prev => ({
          ...prev,
          remove: [...prev.remove, milestoneId]
        }));
      }
    } else {
      if (isPendingAdd) {
        // Cancel the addition
        setPendingConnections(prev => ({
          ...prev,
          add: prev.add.filter(id => id !== milestoneId)
        }));
      } else {
        // Mark for addition
        setPendingConnections(prev => ({
          ...prev,
          add: [...prev.add, milestoneId]
        }));
      }
    }
  };

  const saveConnections = async () => {
    if (!goal) return;
    
    setLoading(true);
    try {
      // Process removals
      for (const milestoneId of pendingConnections.remove) {
        await fetch(`/api/goals/connect?child_goal_id=${goal.id}&parent_goal_id=${milestoneId}`, {
          method: 'DELETE'
        });
      }

      // Process additions
      for (const milestoneId of pendingConnections.add) {
        await fetch('/api/goals/connect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            child_goal_id: goal.id,
            parent_goal_id: milestoneId,
            weight: 1.0,
            contribution_type: 'both'
          })
        });
      }

      // Reset state
      setPendingConnections({ add: [], remove: [] });
      await fetchCurrentConnections();
      onConnectionsUpdated?.();
      onOpenChange(false);
    } catch (error) {
      console.error('Error saving connections:', error);
    } finally {
      setLoading(false);
    }
  };

  const getConnectionStatus = (milestoneId: string) => {
    const isConnected = connectedMilestones.includes(milestoneId);
    const isPendingAdd = pendingConnections.add.includes(milestoneId);
    const isPendingRemove = pendingConnections.remove.includes(milestoneId);

    if (isConnected && !isPendingRemove) return 'connected';
    if (!isConnected && isPendingAdd) return 'pending-add';
    if (isConnected && isPendingRemove) return 'pending-remove';
    return 'disconnected';
  };

  if (!goal) return null;

  const hasChanges = pendingConnections.add.length > 0 || pendingConnections.remove.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[525px]">
        <DialogHeader>
          <DialogTitle>Connect to Milestones</DialogTitle>
          <DialogDescription>
            Link "{goal.goal_text}" to your long-term milestones. Progress on this goal will contribute to milestone completion.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {milestones.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Trophy className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>No milestones available</p>
                <p className="text-sm mt-1">Create a milestone first to connect goals</p>
              </div>
            ) : (
              milestones.map((milestone) => {
                const status = getConnectionStatus(milestone.id);
                return (
                  <div
                    key={milestone.id}
                    className={cn(
                      "flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors",
                      status === 'connected' && "bg-green-50 border-green-300",
                      status === 'pending-add' && "bg-blue-50 border-blue-300",
                      status === 'pending-remove' && "bg-red-50 border-red-300 opacity-60",
                      status === 'disconnected' && "hover:bg-gray-50"
                    )}
                    onClick={() => toggleMilestone(milestone.id)}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-yellow-500" />
                        <span className="font-medium">{milestone.goal_text}</span>
                      </div>
                      {milestone.target_date && (
                        <p className="text-sm text-gray-500 mt-1">
                          Target: {new Date(milestone.target_date).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {milestone.category && (
                        <Badge variant="outline" className="text-xs">
                          {milestone.category}
                        </Badge>
                      )}
                      {status === 'connected' && <Link2 className="w-4 h-4 text-green-600" />}
                      {status === 'pending-add' && <Link2 className="w-4 h-4 text-blue-600" />}
                      {status === 'pending-remove' && <Unlink className="w-4 h-4 text-red-600" />}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {hasChanges && (
            <div className="mt-4 p-3 bg-yellow-50 rounded-lg">
              <p className="text-sm text-yellow-800">
                {pendingConnections.add.length > 0 && (
                  <span>{pendingConnections.add.length} milestone(s) will be connected. </span>
                )}
                {pendingConnections.remove.length > 0 && (
                  <span>{pendingConnections.remove.length} milestone(s) will be disconnected.</span>
                )}
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              setPendingConnections({ add: [], remove: [] });
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={saveConnections}
            disabled={loading || !hasChanges}
          >
            {loading ? 'Saving...' : 'Save Connections'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}