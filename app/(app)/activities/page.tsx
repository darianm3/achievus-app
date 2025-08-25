'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { User } from '@supabase/supabase-js';
import { ActivityLogger } from '@/components/activities/activity-logger';
import { ActivityHistory } from '@/components/activities/activity-history';
import { GoalProgressTracker } from '@/components/activities/goal-progress-tracker';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Activity, TrendingUp, Clock } from 'lucide-react';
import { Toaster } from '@/components/ui/sonner';

export default function ActivitiesPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const checkUser = useCallback(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      router.push('/login');
    } else {
      setUser(user);
    }
    setIsLoading(false);
  }, [router]);

  useEffect(() => {
    checkUser();
  }, [checkUser]);

  const handleActivityLogged = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleActivityDeleted = () => {
    setRefreshKey(prev => prev + 1);
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen relative flex items-center justify-center">
        <div className="animate-pulse text-blue-600">Loading...</div>
      </div>
    );
  }

  return (
    <>
      <Toaster richColors position="top-center" />
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
        
        <main className="container mx-auto px-4 py-4 lg:py-8 max-w-7xl relative z-10">
          <div className="mb-6">
            <h1 className="text-2xl lg:text-3xl font-bold" style={{
              background: 'linear-gradient(135deg, #2196F3, #673AB7)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              textShadow: '0 2px 10px rgba(33, 150, 243, 0.1)'
            }}>
              Activity Tracking
            </h1>
            <p className="text-sm lg:text-base text-gray-600 mt-1">
              Log activities and track your goal progress
            </p>
          </div>

          <Tabs defaultValue="log" className="space-y-4">
            <TabsList className="grid w-full grid-cols-3 h-auto p-1" style={{
              background: 'rgba(255, 255, 255, 0.7)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              border: '1px solid rgba(255, 255, 255, 0.8)'
            }}>
              <TabsTrigger value="log" className="flex flex-col sm:flex-row items-center gap-1 py-2">
                <Activity className="w-4 h-4" />
                <span className="text-xs sm:text-sm">Log</span>
              </TabsTrigger>
              <TabsTrigger value="progress" className="flex flex-col sm:flex-row items-center gap-1 py-2">
                <TrendingUp className="w-4 h-4" />
                <span className="text-xs sm:text-sm">Progress</span>
              </TabsTrigger>
              <TabsTrigger value="history" className="flex flex-col sm:flex-row items-center gap-1 py-2">
                <Clock className="w-4 h-4" />
                <span className="text-xs sm:text-sm">History</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="log" className="space-y-4">
              <ActivityLogger 
                onlyLinkedToGoals={true}
                onActivityLogged={handleActivityLogged} 
              />
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <h2 className="text-base lg:text-lg font-semibold mb-3" style={{
                    background: 'linear-gradient(135deg, #2196F3, #673AB7)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text'
                  }}>Today&apos;s Progress</h2>
                  <GoalProgressTracker key={`progress-${refreshKey}`} />
                </div>
                
                <div>
                  <h2 className="text-base lg:text-lg font-semibold mb-3" style={{
                    background: 'linear-gradient(135deg, #673AB7, #2196F3)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text'
                  }}>Recent Activities</h2>
                  <ActivityHistory 
                    key={`history-${refreshKey}`}
                    limit={5} 
                    showPatterns={false}
                    onActivityDeleted={handleActivityDeleted}
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="progress" className="space-y-4">
              <GoalProgressTracker 
                key={`full-progress-${refreshKey}`}
                showActivities={true}
              />
            </TabsContent>

            <TabsContent value="history" className="space-y-4">
              <ActivityHistory
                key={`full-history-${refreshKey}`}
                limit={50}
                showPatterns={true}
                onActivityDeleted={handleActivityDeleted}
              />
            </TabsContent>
          </Tabs>
        </main>
      </div>
    </>
  );
}