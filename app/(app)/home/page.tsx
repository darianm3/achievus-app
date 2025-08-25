'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { User } from '@supabase/supabase-js'
import { TodaysGoals } from '@/components/planning/todays-goals'
import { CatchUpReview } from '@/components/checkin/catch-up-review'
import { Target, Calendar, Trophy, TrendingUp, Bell, Settings, Activity } from 'lucide-react'
import Link from 'next/link'
import { ActivityLogger } from '@/components/activities/activity-logger'
import { MilestoneProgressWidget } from '@/components/milestones/milestone-progress-widget'

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [hasMissedDays, setHasMissedDays] = useState(false)
  const [showCatchUp, setShowCatchUp] = useState(true)
  const [completedGoals, setCompletedGoals] = useState(0)
  const [totalGoals, setTotalGoals] = useState(0)
  const [refreshCounter, setRefreshCounter] = useState(0)

  useEffect(() => {
    const checkUser = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        setUser(user)
        // Check for missed days after user is authenticated
        checkMissedDays()
        fetchGoalStats()
      }
      setIsLoading(false)
    }
    
    checkUser()
  }, [])

  const checkMissedDays = async () => {
    try {
      const response = await fetch('/api/checkin/missed-days')
      if (response.ok) {
        const data = await response.json()
        setHasMissedDays(data.totalMissed > 0)
      }
    } catch (error) {
      console.error('Error checking missed days:', error)
    }
  }

  const fetchGoalStats = async () => {
    try {
      const today = new Date().toISOString().split('T')[0]
      const response = await fetch(`/api/planning?date=${today}`)
      if (response.ok) {
        const data = await response.json()
        if (data.checkin?.goals_planned) {
          setTotalGoals(data.checkin.goals_planned.length)
          // Count completed goals from progress
          if (data.checkin.goals_progress) {
            let completed = 0
            data.checkin.goals_planned.forEach((goal: { id: string; goal_type: string; target_value?: number }) => {
              const progress = data.checkin.goals_progress[goal.id] || 0
              if (goal.goal_type === 'binary' && progress > 0) completed++
              else if (goal.goal_type === 'maximize' && goal.target_value && progress >= goal.target_value) completed++
              else if (goal.goal_type === 'minimize' && goal.target_value !== null && goal.target_value !== undefined && progress <= goal.target_value) completed++
            })
            setCompletedGoals(completed)
          }
        }
      }
    } catch (error) {
      console.error('Error fetching goal stats:', error)
    }
  }

  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-pulse text-blue-600">Loading...</div>
      </div>
    )
  }

  const completionPercentage = totalGoals > 0 ? Math.round((completedGoals / totalGoals) * 100) : 0

  return (
    <>
      <style jsx global>{`
        .glass-card {
          background: rgba(255, 255, 255, 0.75);
          backdrop-filter: blur(60px);
          -webkit-backdrop-filter: blur(60px);
          border: 1px solid rgba(255, 255, 255, 0.8);
          box-shadow: 0 12px 40px rgba(0, 0, 0, 0.12), 
                      0 2px 0 rgba(255, 255, 255, 0.95) inset, 
                      0 -2px 0 rgba(0, 0, 0, 0.08) inset;
          border-radius: 1.5rem;
          padding: 1.75rem;
          transition: all 0.8s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
        }
        
        .glass-card:hover {
          transform: translateY(-8px) scale(1.02);
          box-shadow: 0 20px 60px rgba(33, 150, 243, 0.15);
          background: rgba(255, 255, 255, 0.95);
        }
        
        .stat-card {
          text-align: center;
          padding: 1.5rem;
          background: rgba(255, 255, 255, 0.7);
          backdrop-filter: blur(50px);
          -webkit-backdrop-filter: blur(50px);
          border: 1px solid rgba(255, 255, 255, 0.85);
          border-radius: 1.25rem;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1), 
                      0 2px 0 rgba(255, 255, 255, 0.95) inset, 
                      0 -1px 0 rgba(0, 0, 0, 0.05) inset;
          transition: all 0.6s ease;
        }
        
        .stat-card:hover {
          transform: translateY(-6px);
          box-shadow: 0 16px 45px rgba(33, 150, 243, 0.15);
          background: rgba(255, 255, 255, 0.85);
        }
        
        .glass-button {
          padding: 1rem 2rem;
          border-radius: 1.25rem;
          font-weight: 600;
          backdrop-filter: blur(25px);
          -webkit-backdrop-filter: blur(25px);
          border: 1px solid rgba(255, 255, 255, 0.5);
          box-shadow: 0 8px 25px rgba(0, 0, 0, 0.1), 
                      0 1px 0 rgba(255, 255, 255, 0.6) inset;
          transition: all 0.6s cubic-bezier(0.4, 0, 0.2, 1);
          cursor: pointer;
        }
        
        .glass-button:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 35px rgba(0, 0, 0, 0.15);
        }
        
        .gradient-text-primary {
          background: linear-gradient(135deg, #2196F3, #673AB7);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        
        .gradient-text-success {
          background: linear-gradient(135deg, #4CAF50, #45a049);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        
        .btn-primary {
          background: linear-gradient(135deg, #2196F3, #1976D2);
          color: white;
        }
        
        .video-bg-container {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 40vh;
          z-index: 0;
          overflow: hidden;
          mask: linear-gradient(to bottom, 
            rgba(0, 0, 0, 1) 0%,
            rgba(0, 0, 0, 1) 60%,
            rgba(0, 0, 0, 0.8) 75%,
            rgba(0, 0, 0, 0.4) 85%,
            rgba(0, 0, 0, 0) 100%
          );
          -webkit-mask: linear-gradient(to bottom, 
            rgba(0, 0, 0, 1) 0%,
            rgba(0, 0, 0, 1) 60%,
            rgba(0, 0, 0, 0.8) 75%,
            rgba(0, 0, 0, 0.4) 85%,
            rgba(0, 0, 0, 0) 100%
          );
        }
        
        .video-bg {
          width: 100%;
          height: 100%;
          object-fit: cover;
          opacity: 0.8;
          filter: blur(1px);
        }
      `}</style>
      
      <div className="min-h-screen bg-white relative">
        {/* Video Background */}
        <div className="video-bg-container">
          <video
            autoPlay
            muted
            playsInline
            className="video-bg"
          >
            <source src="/background-video.mp4" type="video/mp4" />
          </video>
        </div>
        
        {/* Main Content */}
        <main className="container mx-auto px-4 py-8 lg:py-12 max-w-7xl relative z-10">
          {/* Catch-up Review - Priority at top */}
          {hasMissedDays && showCatchUp && (
            <div className="mb-6">
              <CatchUpReview 
                onComplete={() => {
                  setShowCatchUp(false)
                  setHasMissedDays(false)
                  checkMissedDays()
                }}
                onSkip={() => setShowCatchUp(false)}
              />
            </div>
          )}

          {/* Desktop Bento Grid / Mobile Stack */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
            {/* Quick Activity Logger - Full width on mobile, left side on desktop */}
            <div className="lg:col-span-8">
              <ActivityLogger 
                onlyLinkedToGoals={true}
                onActivityLogged={async () => {
                  await fetchGoalStats()
                  setRefreshCounter(prev => prev + 1)
                }}
              />
            </div>

            {/* Stats Cards - Stack on mobile, right side on desktop */}
            <div className="lg:col-span-4 space-y-4">
              <h2 className="text-xl font-bold gradient-text-primary lg:hidden">Today's Snapshot</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="stat-card">
                  <div className="flex items-center gap-2 mb-2">
                    <Trophy className="w-4 h-4 text-blue-600" />
                    <span className="text-xs text-gray-600 uppercase tracking-wider">Progress</span>
                  </div>
                  <div className="text-3xl font-extrabold gradient-text-primary">
                    {completionPercentage}%
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {completedGoals}/{totalGoals} goals
                  </p>
                </div>

                <div className="stat-card">
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="w-4 h-4 text-purple-600" />
                    <span className="text-xs text-gray-600 uppercase tracking-wider">Streak</span>
                  </div>
                  <div className="text-3xl font-extrabold gradient-text-primary">
                    3 days
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Keep going!
                  </p>
                </div>

                <div className="stat-card">
                  <div className="flex items-center gap-2 mb-2">
                    <Target className="w-4 h-4 text-green-600" />
                    <span className="text-xs text-gray-600 uppercase tracking-wider">Focus</span>
                  </div>
                  <div className="text-3xl font-extrabold gradient-text-success">
                    2.5h
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Today's time
                  </p>
                </div>

                <div className="stat-card">
                  <div className="flex items-center gap-2 mb-2">
                    <Bell className="w-4 h-4 text-orange-600" />
                    <span className="text-xs text-gray-600 uppercase tracking-wider">Check-in</span>
                  </div>
                  <div className="text-3xl font-extrabold gradient-text-primary">
                    8PM
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Next session
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Activity History Button - Full width */}
          <div className="mb-6">
            <Link href="/activities" className="block">
              <button className="glass-button btn-primary w-full text-sm py-3">
                <Activity className="w-4 h-4 mr-2 inline" />
                View Full Activity History
              </button>
            </Link>
          </div>

          {/* Bento Grid - Today's Goals and Quick Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
            {/* Today's Goals - Full width on mobile, 8 cols on desktop */}
            <div className="lg:col-span-8">
              <TodaysGoals userId={user.id} refreshTrigger={refreshCounter} />
            </div>

            {/* Quick Actions & Motivation - Full width on mobile, 4 cols on desktop */}
            <div className="lg:col-span-4 space-y-4">
              <div className="glass-card">
                <h3 className="text-lg font-bold gradient-text-primary mb-4">Quick Actions</h3>
                <div className="space-y-2">
                  <Link href="/planning" className="block">
                    <button className="glass-button bg-white/50 text-gray-700 w-full justify-start text-left py-3">
                      <Calendar className="w-4 h-4 mr-2 inline" />
                      Plan Tomorrow
                    </button>
                  </Link>
                  <Link href="/checkin" className="block">
                    <button className="glass-button bg-white/50 text-gray-700 w-full justify-start text-left py-3">
                      <Target className="w-4 h-4 mr-2 inline" />
                      Evening Check-in
                    </button>
                  </Link>
                  <Link href="/goals" className="block">
                    <button className="glass-button bg-white/50 text-gray-700 w-full justify-start text-left py-3">
                      <Settings className="w-4 h-4 mr-2 inline" />
                      Manage Goals
                    </button>
                  </Link>
                </div>
              </div>

              {/* Daily Motivation - Glass style */}
              <div className="glass-card" style={{ 
                background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.8), rgba(251, 191, 36, 0.1))',
                borderColor: 'rgba(251, 191, 36, 0.2)'
              }}>
                <p className="text-sm italic text-gray-700">
                  "The only way to do great work is to love what you do."
                </p>
                <p className="text-xs text-gray-500 mt-2">- Steve Jobs</p>
              </div>
            </div>
          </div>

          {/* Milestone Progress - Full width */}
          <div>
            <MilestoneProgressWidget compact={false} />
          </div>
        </main>
      </div>
    </>
  )
}