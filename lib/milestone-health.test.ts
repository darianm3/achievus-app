import { describe, it, expect } from 'vitest';
import {
  calculateMilestoneHealth,
  getHealthStatusColor,
  getHealthStatusIcon,
  calculateGoalPerformanceForPeriod,
  type HealthStatus,
  type GoalPerformance
} from './milestone-health';
import { Goal } from '@/types/goals';

describe('Milestone Health Calculations', () => {
  describe('calculateMilestoneHealth', () => {
    it('should return off-track status for empty goals', () => {
      const result = calculateMilestoneHealth([]);
      expect(result.score).toBe(0);
      expect(result.status).toBe('off-track');
      expect(result.goalScores).toEqual({});
    });

    it('should calculate on-track status correctly (>= 80%)', () => {
      const mockGoals: GoalPerformance[] = [
        {
          goal: {
            id: 'goal-1',
            user_id: 'test',
            goal_text: 'Daily reading',
            goal_level: 'goal',
            frequency: 'daily',
            status: 'in_progress',
            created_at: '2024-01-01',
            updated_at: '2024-01-01'
          },
          weight: 1,
          periodPerformance: { completed: 6, required: 7 }
        },
        {
          goal: {
            id: 'goal-2',
            user_id: 'test',
            goal_text: 'Weekly review',
            goal_level: 'goal',
            frequency: 'weekly',
            status: 'in_progress',
            created_at: '2024-01-01',
            updated_at: '2024-01-01'
          },
          weight: 1,
          periodPerformance: { completed: 1, required: 1 }
        }
      ];

      const result = calculateMilestoneHealth(mockGoals);
      expect(result.status).toBe('on-track');
      expect(result.score).toBeGreaterThanOrEqual(0.8);
      expect(result.goalScores['goal-1']).toBeCloseTo(0.857, 2);
      expect(result.goalScores['goal-2']).toBe(1);
    });

    it('should calculate at-risk status correctly (50-79%)', () => {
      const mockGoals: GoalPerformance[] = [
        {
          goal: {
            id: 'goal-1',
            user_id: 'test',
            goal_text: 'Daily exercise',
            goal_level: 'goal',
            frequency: 'daily',
            status: 'in_progress',
            created_at: '2024-01-01',
            updated_at: '2024-01-01'
          },
          weight: 1,
          periodPerformance: { completed: 4, required: 7 }
        },
        {
          goal: {
            id: 'goal-2',
            user_id: 'test',
            goal_text: 'Weekly planning',
            goal_level: 'goal',
            frequency: 'weekly',
            status: 'in_progress',
            created_at: '2024-01-01',
            updated_at: '2024-01-01'
          },
          weight: 1,
          periodPerformance: { completed: 1, required: 1 }
        }
      ];

      const result = calculateMilestoneHealth(mockGoals);
      expect(result.status).toBe('at-risk');
      expect(result.score).toBeGreaterThanOrEqual(0.5);
      expect(result.score).toBeLessThan(0.8);
    });

    it('should calculate off-track status correctly (< 50%)', () => {
      const mockGoals: GoalPerformance[] = [
        {
          goal: {
            id: 'goal-1',
            user_id: 'test',
            goal_text: 'Daily meditation',
            goal_level: 'goal',
            frequency: 'daily',
            status: 'in_progress',
            created_at: '2024-01-01',
            updated_at: '2024-01-01'
          },
          weight: 1,
          periodPerformance: { completed: 1, required: 7 }
        },
        {
          goal: {
            id: 'goal-2',
            user_id: 'test',
            goal_text: 'Weekly check-in',
            goal_level: 'goal',
            frequency: 'weekly',
            status: 'in_progress',
            created_at: '2024-01-01',
            updated_at: '2024-01-01'
          },
          weight: 1,
          periodPerformance: { completed: 0, required: 1 }
        }
      ];

      const result = calculateMilestoneHealth(mockGoals);
      expect(result.status).toBe('off-track');
      expect(result.score).toBeLessThan(0.5);
    });

    it('should apply custom weights correctly', () => {
      const mockGoals: GoalPerformance[] = [
        {
          goal: {
            id: 'goal-1',
            user_id: 'test',
            goal_text: 'High priority task',
            goal_level: 'goal',
            frequency: 'daily',
            status: 'in_progress',
            created_at: '2024-01-01',
            updated_at: '2024-01-01'
          },
          weight: 3, // High weight
          periodPerformance: { completed: 7, required: 7 } // 100%
        },
        {
          goal: {
            id: 'goal-2',
            user_id: 'test',
            goal_text: 'Low priority task',
            goal_level: 'goal',
            frequency: 'daily',
            status: 'in_progress',
            created_at: '2024-01-01',
            updated_at: '2024-01-01'
          },
          weight: 1, // Low weight
          periodPerformance: { completed: 0, required: 7 } // 0%
        }
      ];

      const result = calculateMilestoneHealth(mockGoals);
      // Weighted score should be (1.0 * 3 + 0.0 * 1) / 4 = 0.75
      expect(result.score).toBeCloseTo(0.75, 2);
      expect(result.status).toBe('at-risk');
    });

    it('should handle one-time goals correctly', () => {
      const mockGoals: GoalPerformance[] = [
        {
          goal: {
            id: 'goal-1',
            user_id: 'test',
            goal_text: 'Complete project',
            goal_level: 'goal',
            frequency: 'one-time',
            status: 'completed',
            created_at: '2024-01-01',
            updated_at: '2024-01-01'
          },
          weight: 1,
          periodPerformance: { completed: 0, required: 0 } // Not used for one-time
        },
        {
          goal: {
            id: 'goal-2',
            user_id: 'test',
            goal_text: 'Start project',
            goal_level: 'goal',
            frequency: 'one-time',
            status: 'in_progress',
            created_at: '2024-01-01',
            updated_at: '2024-01-01'
          },
          weight: 1,
          periodPerformance: { completed: 0, required: 0 } // Not used for one-time
        }
      ];

      const result = calculateMilestoneHealth(mockGoals);
      expect(result.goalScores['goal-1']).toBe(1); // Completed
      expect(result.goalScores['goal-2']).toBe(0); // Not completed
      expect(result.score).toBe(0.5); // Average of 1 and 0
    });

    it('should cap goal scores at 1.0 maximum', () => {
      const mockGoals: GoalPerformance[] = [
        {
          goal: {
            id: 'goal-1',
            user_id: 'test',
            goal_text: 'Overachiever goal',
            goal_level: 'goal',
            frequency: 'daily',
            status: 'in_progress',
            created_at: '2024-01-01',
            updated_at: '2024-01-01'
          },
          weight: 1,
          periodPerformance: { completed: 10, required: 7 } // > 100%
        }
      ];

      const result = calculateMilestoneHealth(mockGoals);
      expect(result.goalScores['goal-1']).toBe(1); // Capped at 1
      expect(result.score).toBe(1);
    });
  });

  describe('getHealthStatusColor', () => {
    it('should return correct colors for each status', () => {
      expect(getHealthStatusColor('on-track')).toContain('green');
      expect(getHealthStatusColor('at-risk')).toContain('yellow');
      expect(getHealthStatusColor('off-track')).toContain('red');
      expect(getHealthStatusColor('invalid' as HealthStatus)).toContain('gray');
    });
  });

  describe('getHealthStatusIcon', () => {
    it('should return correct icons for each status', () => {
      expect(getHealthStatusIcon('on-track')).toBe('✅');
      expect(getHealthStatusIcon('at-risk')).toBe('⚠️');
      expect(getHealthStatusIcon('off-track')).toBe('🔴');
      expect(getHealthStatusIcon('invalid' as HealthStatus)).toBe('❓');
    });
  });

  describe('calculateGoalPerformanceForPeriod', () => {
    const mockDailyGoal: Goal = {
      id: 'goal-1',
      user_id: 'test',
      goal_text: 'Daily task',
      goal_level: 'goal',
      frequency: 'daily',
      status: 'in_progress',
      created_at: '2024-01-01',
      updated_at: '2024-01-01'
    };

    const mockWeeklyGoal: Goal = {
      id: 'goal-2',
      user_id: 'test',
      goal_text: 'Weekly task',
      goal_level: 'goal',
      frequency: 'weekly',
      status: 'in_progress',
      created_at: '2024-01-01',
      updated_at: '2024-01-01'
    };

    it('should calculate daily goal performance correctly', () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-07'); // 7 days
      const checkinsData = [
        { date: '2024-01-01', goals_completed: { 'goal-1': true } },
        { date: '2024-01-02', goals_completed: { 'goal-1': false } },
        { date: '2024-01-03', goals_completed: { 'goal-1': true } },
        { date: '2024-01-04', goals_completed: { 'goal-1': true } },
        { date: '2024-01-05', goals_completed: { 'goal-1': false } },
        { date: '2024-01-06', goals_completed: { 'goal-1': true } },
        { date: '2024-01-07', goals_completed: { 'goal-1': true } }
      ];

      const result = calculateGoalPerformanceForPeriod(
        mockDailyGoal,
        checkinsData,
        startDate,
        endDate
      );

      expect(result.required).toBe(7);
      expect(result.completed).toBe(5);
    });

    it('should calculate weekly goal performance correctly', () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-14'); // 2 weeks
      const checkinsData = [
        { date: '2024-01-07', goals_completed: { 'goal-2': true } },
        { date: '2024-01-14', goals_completed: { 'goal-2': false } }
      ];

      const result = calculateGoalPerformanceForPeriod(
        mockWeeklyGoal,
        checkinsData,
        startDate,
        endDate
      );

      expect(result.required).toBe(2); // 14 days = 2 weeks
      expect(result.completed).toBe(1);
    });

    it('should filter checkins by date range', () => {
      const startDate = new Date('2024-01-03');
      const endDate = new Date('2024-01-05');
      const checkinsData = [
        { date: '2024-01-01', goals_completed: { 'goal-1': true } }, // Outside range
        { date: '2024-01-02', goals_completed: { 'goal-1': true } }, // Outside range
        { date: '2024-01-03', goals_completed: { 'goal-1': true } }, // In range
        { date: '2024-01-04', goals_completed: { 'goal-1': false } }, // In range
        { date: '2024-01-05', goals_completed: { 'goal-1': true } }, // In range
        { date: '2024-01-06', goals_completed: { 'goal-1': true } }, // Outside range
      ];

      const result = calculateGoalPerformanceForPeriod(
        mockDailyGoal,
        checkinsData,
        startDate,
        endDate
      );

      expect(result.required).toBe(3); // 3 days in range
      expect(result.completed).toBe(2); // 2 completed in range
    });

    it('should handle empty checkins data', () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-07');
      const checkinsData: any[] = [];

      const result = calculateGoalPerformanceForPeriod(
        mockDailyGoal,
        checkinsData,
        startDate,
        endDate
      );

      expect(result.required).toBe(7);
      expect(result.completed).toBe(0);
    });

    it('should handle missing goals_completed field', () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-03');
      const checkinsData = [
        { date: '2024-01-01', goals_completed: { 'goal-1': true } },
        { date: '2024-01-02' }, // Missing goals_completed
        { date: '2024-01-03', goals_completed: {} } // Empty goals_completed
      ];

      const result = calculateGoalPerformanceForPeriod(
        mockDailyGoal,
        checkinsData,
        startDate,
        endDate
      );

      expect(result.required).toBe(3);
      expect(result.completed).toBe(1); // Only count the valid completion
    });
  });
});