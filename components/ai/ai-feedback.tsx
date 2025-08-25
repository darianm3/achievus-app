'use client';

import { toast } from 'sonner';
import { Bot, Trophy, TrendingUp, AlertCircle, Flame, Target } from 'lucide-react';

export type FeedbackType = 'complete' | 'progress' | 'skip' | 'fail' | 'streak';

interface AIFeedbackOptions {
  type: FeedbackType;
  goalText: string;
  value?: number;
  targetValue?: number;
  personalityLevel?: number;
}

export async function showAIFeedback(options: AIFeedbackOptions) {
  const { type, goalText, value, targetValue, personalityLevel = 5 } = options;
  
  try {
    // Call API for contextual AI response
    const response = await fetch('/api/ai/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type,
        goalText,
        value,
        targetValue,
        personalityLevel
      })
    });

    if (!response.ok) {
      throw new Error('Failed to get AI feedback');
    }

    const data = await response.json();
    
    // Choose icon and style based on feedback type
    let icon: React.ReactNode;
    let className = '';
    
    switch (type) {
      case 'complete':
        icon = <Trophy className="w-5 h-5" />;
        className = 'bg-green-50 border-green-200';
        break;
      case 'progress':
        icon = <TrendingUp className="w-5 h-5" />;
        className = 'bg-blue-50 border-blue-200';
        break;
      case 'skip':
      case 'fail':
        icon = <AlertCircle className="w-5 h-5" />;
        className = 'bg-orange-50 border-orange-200';
        break;
      case 'streak':
        icon = <Flame className="w-5 h-5" />;
        className = 'bg-purple-50 border-purple-200';
        break;
      default:
        icon = <Target className="w-5 h-5" />;
        className = 'bg-gray-50 border-gray-200';
    }

    // Show toast with AI response
    toast.custom((t) => (
      <div className={`flex items-start gap-3 p-4 rounded-lg border ${className} shadow-lg max-w-md`}>
        <div className="flex-shrink-0 mt-0.5">
          {icon}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <Bot className="w-4 h-4 text-gray-600" />
            <span className="text-xs font-medium text-gray-600">Acheivus</span>
          </div>
          <p className="text-sm text-gray-800 leading-relaxed">
            {data.message}
          </p>
        </div>
      </div>
    ), {
      duration: 5000,
      position: 'top-center',
    });
    
  } catch (error) {
    // Fallback to local responses if API fails
    const fallbackMessages = {
      complete: [`Great job completing "${goalText}"! Keep it up!`, `✓ "${goalText}" done! You're on fire!`],
      progress: [`Making progress on "${goalText}"!`, `Every step counts! Keep going with "${goalText}"`],
      skip: [`Remember, "${goalText}" is important for your growth.`, `Skipping "${goalText}"? Tomorrow is a new day.`],
      fail: [`"${goalText}" didn't go as planned. What can we learn?`, `Setback with "${goalText}"? Let's refocus.`],
      streak: [`Amazing streak with "${goalText}"!`, `Consistency is key! "${goalText}" streak continues!`]
    };
    
    const messages = fallbackMessages[type] || [`Keep working on "${goalText}"!`];
    const randomMessage = messages[Math.floor(Math.random() * messages.length)];
    
    toast(randomMessage, {
      icon: <Bot className="w-5 h-5" />,
      duration: 4000,
    });
  }
}

// Quick preset functions for common actions
export const aiFeedback = {
  goalComplete: (goalText: string, personalityLevel?: number) => 
    showAIFeedback({ type: 'complete', goalText, personalityLevel }),
  
  goalProgress: (goalText: string, value: number, targetValue: number, personalityLevel?: number) =>
    showAIFeedback({ type: 'progress', goalText, value, targetValue, personalityLevel }),
  
  goalSkipped: (goalText: string, personalityLevel?: number) =>
    showAIFeedback({ type: 'skip', goalText, personalityLevel }),
  
  goalFailed: (goalText: string, personalityLevel?: number) =>
    showAIFeedback({ type: 'fail', goalText, personalityLevel }),
  
  goalStreak: (goalText: string, personalityLevel?: number) =>
    showAIFeedback({ type: 'streak', goalText, personalityLevel })
};