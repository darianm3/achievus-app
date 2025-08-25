'use client'

import { UserPlus, LogIn, Target, Trophy, TrendingUp, Calendar, Activity, Bell } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef } from 'react'

export default function LandingPage() {
  const heroRef = useRef<HTMLDivElement>(null)
  const stepsRef = useRef<HTMLDivElement>(null)
  const exampleRef = useRef<HTMLDivElement>(null)
  const featuresRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const observerOptions = {
      threshold: 0.1,
      rootMargin: '0px 0px -50px 0px'
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('animate-in')
        }
      })
    }, observerOptions)

    // Observe all sections
    const sections = document.querySelectorAll('.animate-section')
    sections.forEach(section => observer.observe(section))

    return () => observer.disconnect()
  }, [])

  return (
    <>
      <style jsx global>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes slideInLeft {
          from {
            opacity: 0;
            transform: translateX(-30px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes slideInRight {
          from {
            opacity: 0;
            transform: translateX(30px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.9);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }

        .animate-section {
          opacity: 0;
          transition: all 0.8s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .animate-in {
          opacity: 1;
        }

        .animate-fadeInUp {
          animation: fadeInUp 0.8s ease-out forwards;
        }

        .animate-fadeIn {
          animation: fadeIn 1s ease-out forwards;
        }

        .animate-slideInLeft {
          animation: slideInLeft 0.8s ease-out forwards;
        }

        .animate-slideInRight {
          animation: slideInRight 0.8s ease-out forwards;
        }

        .animate-scaleIn {
          animation: scaleIn 0.6s ease-out forwards;
        }

        .animate-float {
          animation: float 3s ease-in-out infinite;
        }

        .glass {
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.2);
        }

        .glass-white {
          background: rgba(255, 255, 255, 0.7);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.3);
        }

        .glass-card {
          background: rgba(255, 255, 255, 0.8);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.3);
          box-shadow: 
            0 8px 32px rgba(0, 0, 0, 0.08),
            inset 0 2px 0 rgba(255, 255, 255, 0.6),
            inset 0 -2px 0 rgba(0, 0, 0, 0.05);
          border-radius: 20px;
          padding: 24px;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .glass-card:hover {
          transform: translateY(-5px);
          box-shadow: 
            0 12px 40px rgba(0, 0, 0, 0.12),
            inset 0 2px 0 rgba(255, 255, 255, 0.7),
            inset 0 -2px 0 rgba(0, 0, 0, 0.05);
        }

        .glass-button {
          background: rgba(255, 255, 255, 0.2);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.3);
          transition: all 0.3s ease;
        }

        .glass-button:hover {
          background: rgba(255, 255, 255, 0.3);
          transform: translateY(-2px);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
        }

        .gradient-text {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        .gradient-bg {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        }

        .video-background {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100vh;
          z-index: -1;
          overflow: hidden;
        }
        
        .video-background::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: linear-gradient(
            to bottom,
            rgba(255, 255, 255, 0.1) 0%,
            rgba(255, 255, 255, 0.3) 50%,
            rgba(255, 255, 255, 0.5) 100%
          );
        }
        
        .video-background video {
          width: 100%;
          height: 100%;
          object-fit: cover;
          opacity: 0.4;
        }

        @media (min-width: 768px) {
          .glass-card {
            padding: 32px;
          }
        }
      `}</style>

      <div className="video-background">
        <video
          autoPlay
          muted
          loop
          playsInline
        >
          <source src="/background-video.mp4" type="video/mp4" />
        </video>
      </div>

      <div className="min-h-screen relative">
        {/* Hero Section - Mobile First */}
        <div 
          ref={heroRef}
          className="relative px-4 py-16 md:py-24 lg:py-32 text-center animate-section"
        >
          <div className="max-w-4xl mx-auto">
            <div className="animate-fadeInUp" style={{ animationDelay: '0.1s' }}>
              <div className="flex justify-center items-center gap-3 mb-6">
                <img 
                  src="/icon-96x96.png" 
                  alt="Achievus" 
                  className="w-12 h-12 md:w-16 md:h-16 filter drop-shadow-lg animate-float" 
                />
                <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold gradient-text">
                  Achievus
                </h1>
              </div>
            </div>
            
            <div className="animate-fadeInUp" style={{ animationDelay: '0.2s' }}>
              <p className="text-lg md:text-xl lg:text-2xl text-gray-700 mb-8 max-w-2xl mx-auto px-4">
                Transform your ambitions into achievements with AI-powered goal tracking
              </p>
            </div>

            <div className="animate-fadeInUp" style={{ animationDelay: '0.3s' }}>
              <div className="flex flex-col sm:flex-row gap-4 justify-center px-4">
                <Link href="/signup">
                  <button className="w-full sm:w-auto px-8 py-4 gradient-bg text-white rounded-full font-semibold text-lg shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-300">
                    <UserPlus className="inline w-5 h-5 mr-2" />
                    Get Started Free
                  </button>
                </Link>
                <Link href="/login">
                  <button className="w-full sm:w-auto px-8 py-4 glass-button text-gray-700 rounded-full font-semibold text-lg">
                    <LogIn className="inline w-5 h-5 mr-2" />
                    Sign In
                  </button>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* How It Works Section */}
        <div 
          ref={stepsRef}
          className="px-4 py-16 md:py-20 animate-section"
        >
          <div className="max-w-5xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-bold text-center mb-4 text-gray-800 animate-fadeInUp">
              Your Journey in 3 Simple Steps
            </h2>
            <p className="text-lg md:text-xl text-gray-600 text-center mb-12 max-w-3xl mx-auto animate-fadeInUp" style={{ animationDelay: '0.1s' }}>
              Build a clear path from dreams to daily actions
            </p>
            
            {/* Steps - Mobile First Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 mb-16">
              {/* Step 1 */}
              <div className="text-center animate-scaleIn" style={{ animationDelay: '0.2s' }}>
                <div className="w-16 h-16 gradient-bg rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                  <span className="text-2xl font-bold text-white">1</span>
                </div>
                <h3 className="text-xl font-semibold mb-2">Set Milestones</h3>
                <p className="text-gray-600 px-4">
                  Define your big-picture aspirations
                </p>
              </div>
              
              {/* Step 2 */}
              <div className="text-center animate-scaleIn" style={{ animationDelay: '0.3s' }}>
                <div className="w-16 h-16 gradient-bg rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                  <span className="text-2xl font-bold text-white">2</span>
                </div>
                <h3 className="text-xl font-semibold mb-2">Create Goals</h3>
                <p className="text-gray-600 px-4">
                  Break down into weekly targets
                </p>
              </div>
              
              {/* Step 3 */}
              <div className="text-center animate-scaleIn" style={{ animationDelay: '0.4s' }}>
                <div className="w-16 h-16 gradient-bg rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                  <span className="text-2xl font-bold text-white">3</span>
                </div>
                <h3 className="text-xl font-semibold mb-2">Track Activities</h3>
                <p className="text-gray-600 px-4">
                  Log daily actions toward goals
                </p>
              </div>
            </div>
            
            {/* Example - Mobile Optimized */}
            <div 
              ref={exampleRef}
              className="glass-white rounded-3xl p-6 md:p-8 shadow-xl animate-fadeInUp" 
              style={{ animationDelay: '0.5s' }}
            >
              <h3 className="text-2xl md:text-3xl font-bold text-center mb-8 gradient-text">
                See It In Action
              </h3>
              
              <div className="space-y-6">
                {/* Milestone */}
                <div className="animate-slideInLeft" style={{ animationDelay: '0.6s' }}>
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-10 h-10 gradient-bg rounded-full flex items-center justify-center shadow-md">
                        <Trophy className="w-5 h-5 text-white" />
                      </div>
                    </div>
                    <div className="flex-grow">
                      <h4 className="font-semibold text-lg mb-1">Milestone: Run a Marathon</h4>
                      <p className="text-gray-600 text-sm md:text-base">December 2024 target</p>
                    </div>
                  </div>
                </div>
                
                <div className="ml-5 border-l-2 border-gray-300 h-6"></div>
                
                {/* Goals */}
                <div className="animate-slideInRight" style={{ animationDelay: '0.7s' }}>
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-10 h-10 gradient-bg rounded-full flex items-center justify-center shadow-md">
                        <Target className="w-5 h-5 text-white" />
                      </div>
                    </div>
                    <div className="flex-grow">
                      <h4 className="font-semibold text-lg mb-2">Supporting Goals</h4>
                      <div className="space-y-2">
                        <div className="glass-card p-3">
                          <span className="font-medium text-sm">Weekly:</span> 30+ miles
                        </div>
                        <div className="glass-card p-3">
                          <span className="font-medium text-sm">Monthly:</span> 15+ mile long run
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="ml-5 border-l-2 border-gray-300 h-6"></div>
                
                {/* Activities */}
                <div className="animate-slideInLeft" style={{ animationDelay: '0.8s' }}>
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-10 h-10 gradient-bg rounded-full flex items-center justify-center shadow-md">
                        <Activity className="w-5 h-5 text-white" />
                      </div>
                    </div>
                    <div className="flex-grow">
                      <h4 className="font-semibold text-lg mb-2">Today's Activities</h4>
                      <div className="space-y-2">
                        <div className="glass-card p-3 flex items-center justify-between">
                          <span className="text-sm">Morning run - 6 miles</span>
                          <span className="text-green-600 font-medium text-sm">✓</span>
                        </div>
                        <div className="glass-card p-3 flex items-center justify-between">
                          <span className="text-sm">Core workout - 30 mins</span>
                          <span className="text-green-600 font-medium text-sm">✓</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="mt-8 text-center animate-fadeInUp" style={{ animationDelay: '0.9s' }}>
                <p className="text-gray-600 mb-4 text-sm md:text-base">
                  Every activity contributes to your goals
                </p>
                <Link href="/signup">
                  <button className="px-6 py-3 gradient-bg text-white rounded-full font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-300">
                    Start Your Journey
                  </button>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Features Grid - Mobile Optimized */}
        <div 
          ref={featuresRef}
          className="px-4 py-16 md:py-20 animate-section"
        >
          <div className="max-w-6xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-bold text-center mb-12 text-gray-800 animate-fadeInUp">
              Everything You Need
            </h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
              {[
                { icon: Target, color: 'blue', title: 'Smart Goals', desc: 'Track milestones and daily progress', delay: '0.1s' },
                { icon: TrendingUp, color: 'purple', title: 'AI Coaching', desc: 'Personalized guidance that learns', delay: '0.2s' },
                { icon: Trophy, color: 'green', title: 'Achievements', desc: 'Build streaks and earn badges', delay: '0.3s' },
                { icon: Calendar, color: 'orange', title: 'Daily Planning', desc: 'Intelligent scheduling system', delay: '0.4s' },
                { icon: Activity, color: 'pink', title: 'Activity Log', desc: 'Quick and easy tracking', delay: '0.5s' },
                { icon: Bell, color: 'indigo', title: 'Smart Reminders', desc: 'Stay accountable with check-ins', delay: '0.6s' },
              ].map((feature, index) => (
                <div 
                  key={index}
                  className="glass-card animate-scaleIn group cursor-pointer" 
                  style={{ animationDelay: feature.delay }}
                >
                  <div className="flex items-center gap-3 mb-4">
                    <div className={`p-3 bg-${feature.color}-100 rounded-xl group-hover:scale-110 transition-transform duration-300`}>
                      <feature.icon className={`w-6 h-6 text-${feature.color}-600`} />
                    </div>
                    <h3 className="text-lg md:text-xl font-semibold">{feature.title}</h3>
                  </div>
                  <p className="text-gray-600 text-sm md:text-base">
                    {feature.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Stats Section - Mobile Optimized */}
        <div className="px-4 py-16 md:py-20">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-bold text-center mb-12 text-gray-800 animate-fadeInUp">
              Join Thousands Achieving Dreams
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              {[
                { value: '10K+', label: 'Active Users', delay: '0.1s' },
                { value: '95%', label: 'Success Rate', delay: '0.2s' },
                { value: '1M+', label: 'Goals Achieved', delay: '0.3s' },
                { value: '4.9★', label: 'User Rating', delay: '0.4s' },
              ].map((stat, index) => (
                <div 
                  key={index}
                  className="glass-card text-center animate-scaleIn" 
                  style={{ animationDelay: stat.delay }}
                >
                  <div className="text-2xl md:text-3xl font-bold gradient-text">
                    {stat.value}
                  </div>
                  <div className="text-xs md:text-sm text-gray-600 mt-2">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* CTA Section */}
        <div className="px-4 py-20 md:py-24 text-center">
          <div className="max-w-2xl mx-auto animate-fadeInUp">
            <h2 className="text-3xl md:text-4xl font-bold mb-6 text-gray-800">
              Ready to Transform Your Life?
            </h2>
            <p className="text-lg md:text-xl text-gray-600 mb-8">
              Start your journey today with AI coaching
            </p>
            <Link href="/signup">
              <button className="px-8 py-4 gradient-bg text-white rounded-full font-semibold text-lg shadow-xl hover:shadow-2xl transform hover:-translate-y-1 transition-all duration-300">
                Get Started - It's Free
              </button>
            </Link>
            <p className="text-sm text-gray-500 mt-4">
              No credit card required • Beta access with invite code
            </p>
          </div>
        </div>
      </div>
    </>
  )
}