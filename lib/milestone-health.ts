import { Goal } from '@/types/goals';

export type HealthStatus = 'on-track' | 'at-risk' | 'off-track';

export interface HealthScore {
  score: number;
  status: HealthStatus;
  goalScores: Record<string, number>;
}

export interface GoalPerformance {
  goal: Goal;
  weight?: number;
  periodPerformance: {
    completed: number;
    required: number;
  };
}

export function calculateMilestoneHealth(
  linkedGoals: GoalPerformance[]
): HealthScore {
  if (!linkedGoals.length) {
    return { score: 0, status: 'off-track', goalScores: {} };
  }
  
  let totalWeight = 0;
  let weightedScore = 0;
  const goalScores: Record<string, number> = {};
  
  for (const { goal, weight = 1, periodPerformance } of linkedGoals) {
    let goalScore = 0;
    
    if (goal.frequency === 'daily' || goal.frequency === 'weekly') {
      goalScore = periodPerformance.required > 0 
        ? periodPerformance.completed / periodPerformance.required 
        : 0;
    } else if (goal.frequency === 'one-time') {
      goalScore = goal.status === 'completed' ? 1 : 0;
    }
    
    goalScore = Math.min(1, goalScore);
    goalScores[goal.id] = goalScore;
    
    weightedScore += goalScore * weight;
    totalWeight += weight;
  }
  
  const finalScore = totalWeight > 0 ? weightedScore / totalWeight : 0;
  
  let status: HealthStatus;
  if (finalScore >= 0.8) status = 'on-track';
  else if (finalScore >= 0.5) status = 'at-risk';
  else status = 'off-track';
  
  return { score: finalScore, status, goalScores };
}

export function getHealthStatusColor(status: HealthStatus): string {
  switch (status) {
    case 'on-track':
      return 'text-green-600 bg-green-50 border-green-200';
    case 'at-risk':
      return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    case 'off-track':
      return 'text-red-600 bg-red-50 border-red-200';
    default:
      return 'text-gray-600 bg-gray-50 border-gray-200';
  }
}

export function getHealthStatusIcon(status: HealthStatus): string {
  switch (status) {
    case 'on-track':
      return '✅';
    case 'at-risk':
      return '⚠️';
    case 'off-track':
      return '🔴';
    default:
      return '❓';
  }
}

export function calculateGoalPerformanceForPeriod(
  goal: Goal,
  checkinsData: any[],
  startDate: Date,
  endDate: Date
): { completed: number; required: number } {
  const relevantCheckins = checkinsData.filter(checkin => {
    const checkinDate = new Date(checkin.date);
    return checkinDate >= startDate && checkinDate <= endDate;
  });

  let completed = 0;
  let required = 0;

  if (goal.frequency === 'daily') {
    const daysDiff = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    required = daysDiff;
    completed = relevantCheckins.filter(c => c.goals_completed?.[goal.id]).length;
  } else if (goal.frequency === 'weekly') {
    const weeksDiff = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 7)) + 1;
    required = weeksDiff;
    completed = relevantCheckins.filter(c => c.goals_completed?.[goal.id]).length;
  }

  return { completed, required };
}