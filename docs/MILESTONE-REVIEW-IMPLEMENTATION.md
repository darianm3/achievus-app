# Milestone Review & Identity Goals Implementation Plan

## 🚀 Implementation Status

### Completed Phases:
- ✅ **Phase 1: Database Schema** - Migration file created at `supabase/migrations/005_add_milestone_types.sql`
- ✅ **Phase 2: API & Backend** - All API endpoints and core logic implemented
- ✅ **Phase 3: UI Components** - All milestone review UI components built and integrated

### Next Steps:
- 📋 **Phase 4: Testing & Polish** - Test the complete flow and handle edge cases

## Quick Start
This document provides a complete implementation plan for adding milestone types (achievement vs identity), health scoring, and AI-generated weekly reflection questions to the Wenze app.

### Prerequisites
- Existing Wenze app with goals and milestones system
- Supabase for database
- Pinecone for vector storage
- OpenAI API for question generation
- Current milestone system uses `goal_level = 'milestone'` in goals table

## Overview
Implement milestone types (achievement vs identity), health scoring for identity milestones, and weekly/monthly review reflections integrated into the existing checkin system.

## ✅ Phase 1: Database Schema Updates [COMPLETED]

### 1.1 Add Milestone Type Fields
```sql
-- Migration: add_milestone_types.sql
ALTER TABLE goals
  ADD COLUMN milestone_type TEXT DEFAULT 'achievement' 
    CHECK (milestone_type IN ('achievement', 'identity')),
  ADD COLUMN review_cadence TEXT DEFAULT 'none'
    CHECK (review_cadence IN ('none', 'weekly', 'monthly', 'quarterly')),
  ADD COLUMN success_criteria JSONB DEFAULT '{}',
  ADD COLUMN last_review_date DATE,
  ADD COLUMN next_review_date DATE;

-- Update existing milestones based on target_date
UPDATE goals 
SET milestone_type = CASE 
  WHEN target_date IS NOT NULL THEN 'achievement'
  ELSE 'identity'
END
WHERE goal_level = 'milestone';

-- Set default review cadence for identity milestones
UPDATE goals
SET review_cadence = 'weekly',
    next_review_date = DATE_TRUNC('week', CURRENT_DATE) + INTERVAL '6 days'
WHERE goal_level = 'milestone' 
  AND milestone_type = 'identity';
```

### 1.2 Create Milestone Reviews Table
```sql
-- Store reflection responses and health scores
CREATE TABLE milestone_reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  milestone_id UUID NOT NULL REFERENCES goals(id),
  review_date DATE NOT NULL,
  health_score DECIMAL(3,2) CHECK (health_score >= 0 AND health_score <= 1),
  health_status TEXT CHECK (health_status IN ('on-track', 'at-risk', 'off-track')),
  reflection_responses JSONB, -- {prompt: question, response: answer}[]
  linked_goals_performance JSONB, -- {goal_id: score}
  ai_summary TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(milestone_id, review_date)
);

-- Index for quick lookups
CREATE INDEX idx_milestone_reviews_next ON goals(next_review_date) 
WHERE goal_level = 'milestone' AND review_cadence != 'none';
```

### Implementation Details:
- **Migration file created:** `supabase/migrations/005_add_milestone_types.sql`
- **To apply:** Run the migration file in Supabase SQL Editor
- **What it adds:**
  - `milestone_type` field (achievement vs identity)
  - `review_cadence` field (none, weekly, monthly, quarterly)
  - `success_criteria` JSONB field for custom metrics
  - `last_review_date` and `next_review_date` fields
  - New `milestone_reviews` table for storing reflections
  - Functions for calculating health scores
  - Proper indexes and RLS policies

## ✅ Phase 2: API & Backend [COMPLETED]

### 2.1 Implemented Files:

#### Health Score Calculation (`lib/milestone-health.ts`)
- `calculateMilestoneHealth()` - Calculates weighted health scores
- `getHealthStatusColor()` - Returns UI color classes for status
- `getHealthStatusIcon()` - Returns emoji icons for status
- `calculateGoalPerformanceForPeriod()` - Calculates goal completion rates

#### Milestone Reviews API (`app/api/milestones/reviews/route.ts`)
- **GET**: Fetches milestones due for review with linked goals
- **POST**: Creates review, calculates health score, stores in Supabase & Pinecone

#### AI Question Generation (`app/api/milestones/generate-questions/route.ts`)
- Generates 3 personalized reflection questions
- References past reflections and current performance
- Falls back to contextual questions if AI fails

#### Insights & Pattern Analysis (`app/api/milestones/insights/route.ts`)
- Analyzes reflection patterns over time
- Identifies common themes and triggers
- Generates AI-powered actionable insights

#### Reflection Prompts Logic (`lib/reflection-prompts.ts`)
- `generatePersonalizedQuestions()` - Main question generation
- `getContextualFallbackQuestions()` - Status-aware fallbacks
- `trackQuestionEffectiveness()` - Tracks which questions work

#### Pinecone Integration Updates (`lib/pinecone.ts`)
- Added `milestone-review` to MemoryMetadata type
- Added milestone-specific fields (milestoneId, healthStatus, reflectionPrompts)
- Enhanced `findSimilarPatterns()` to support multiple filter options

#### AI Coach Integration (`lib/ai-coach.ts`)
- `getRelevantReflections()` - Fetches past milestone reviews
- `generateCoachingWithReflections()` - Creates coaching messages with context
- `generateAccountabilityMessage()` - Tracks commitment follow-through
- `identifyPatterns()` - Finds success/struggle patterns

### 2.2 Original Type Updates (Already in `types/goals.ts`)
```typescript
// types/goals.ts - Already added to existing types
export type MilestoneType = 'achievement' | 'identity';
export type ReviewCadence = 'none' | 'weekly' | 'monthly' | 'quarterly';
export type HealthStatus = 'on-track' | 'at-risk' | 'off-track';

export interface MilestoneSuccessCriteria {
  goal_weights?: Record<string, number>;
  reflection_prompts?: string[];
  custom_metrics?: Record<string, any>;
}

export interface MilestoneReview {
  id: string;
  milestone_id: string;
  review_date: string;
  health_score: number;
  health_status: HealthStatus;
  reflection_responses: Array<{
    prompt: string;
    response: string;
  }>;
  linked_goals_performance: Record<string, number>;
  ai_summary?: string;
  created_at: string;
}

// Update existing Goal interface
export interface Goal {
  // ... existing fields
  milestone_type?: MilestoneType;
  review_cadence?: ReviewCadence;
  success_criteria?: MilestoneSuccessCriteria;
  last_review_date?: string;
  next_review_date?: string;
}
```

### All TypeScript interfaces are defined in `types/goals.ts` including:
- `MilestoneReview`, `ReflectionResponse`, `MilestoneSuccessCriteria`
- `MilestoneHealthScore`, `CreateMilestoneReviewInput`
- Extended `Goal` interface with milestone review fields

## ✅ Phase 3: UI Components [COMPLETED]

### Completed Components:

### 3.1 Milestone Review Component
```typescript
// components/milestones/milestone-review.tsx
interface MilestoneReviewProps {
  milestone: Goal;
  linkedGoals: Goal[];
  onSubmit: (responses: ReflectionResponse[]) => Promise<void>;
}

export function MilestoneReview({ milestone, linkedGoals, onSubmit }: MilestoneReviewProps) {
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [questions, setQuestions] = useState<string[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(true);
  const healthScore = calculateMilestoneHealth(linkedGoals);
  
  useEffect(() => {
    generateQuestions();
  }, [milestone.id]);
  
  const generateQuestions = async () => {
    setIsLoadingQuestions(true);
    try {
      const response = await fetch('/api/milestones/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          milestone,
          linkedGoals,
          healthScore
        })
      });
      
      const { questions } = await response.json();
      setQuestions(questions);
    } catch (error) {
      console.error('Failed to generate questions:', error);
      // Fallback to emergency questions
      setQuestions([
        "What specific moments this week aligned with this goal?",
        "What got in the way and how did you handle it?",
        "What's one specific thing you'll do differently next week?"
      ]);
    } finally {
      setIsLoadingQuestions(false);
    }
  };
  
  return (
    <Card className="border-2 border-purple-200 bg-gradient-to-br from-purple-50 to-indigo-50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-purple-600" />
            <CardTitle>Weekly Reflection: {milestone.goal_text}</CardTitle>
          </div>
          <HealthBadge status={healthScore.status} />
        </div>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* Health Score Summary */}
        <div className="bg-white rounded-lg p-4">
          <h4 className="font-medium mb-3">This Week's Progress</h4>
          <div className="space-y-2">
            {linkedGoals.map(goal => (
              <GoalHealthRow 
                key={goal.id}
                goal={goal}
                score={healthScore.goalScores[goal.id]}
              />
            ))}
          </div>
        </div>
        
        {/* AI-Generated Reflection Questions */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <h4 className="font-medium">Reflection</h4>
            <Badge variant="outline" className="text-xs">
              <Sparkles className="w-3 h-3 mr-1" />
              AI-Personalized
            </Badge>
          </div>
          
          {isLoadingQuestions ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="ml-2 text-sm text-gray-600">Generating personalized questions...</span>
            </div>
          ) : (
            questions.map((question, idx) => (
              <div key={idx} className="space-y-2">
                <Label className="flex items-start gap-2">
                  <span className="text-purple-600 font-semibold">{idx + 1}.</span>
                  {question}
                </Label>
                <Textarea
                  value={responses[question] || ''}
                  onChange={(e) => setResponses({
                    ...responses,
                    [question]: e.target.value
                  })}
                  placeholder="Take a moment to reflect..."
                  className="mt-1 min-h-[80px]"
                />
              </div>
            ))
          )}
        </div>
        
        <Button onClick={() => onSubmit(responses)}>
          Complete Review
        </Button>
      </CardContent>
    </Card>
  );
}
```

### 3.2 Enhanced Checkin Page Integration
```typescript
// app/checkin/page.tsx - Add to existing checkin
export default function CheckinPage() {
  // ... existing state
  const [milestonesDueForReview, setMilestonesDueForReview] = useState<Goal[]>([]);
  const [showMilestoneReview, setShowMilestoneReview] = useState(false);
  
  useEffect(() => {
    // Check for milestones due for review
    checkMilestoneReviews();
  }, []);
  
  const checkMilestoneReviews = async () => {
    const response = await fetch('/api/milestones/reviews');
    const { milestones_due } = await response.json();
    setMilestonesDueForReview(milestones_due);
  };
  
  // After daily checkin is complete
  const handleDailyCheckinComplete = async () => {
    // ... existing checkin logic
    
    if (milestonesDueForReview.length > 0) {
      setShowMilestoneReview(true);
    }
  };
  
  return (
    <>
      {!showMilestoneReview ? (
        // Existing daily checkin UI
        <DailyCheckin onComplete={handleDailyCheckinComplete} />
      ) : (
        // Milestone review section
        <div className="space-y-6">
          <Alert className="bg-purple-50 border-purple-200">
            <AlertDescription>
              It's time for your weekly reflection! Let's review how you're doing 
              on your long-term identity goals.
            </AlertDescription>
          </Alert>
          
          {milestonesDueForReview.map(milestone => (
            <MilestoneReview
              key={milestone.id}
              milestone={milestone}
              linkedGoals={milestone.child_goals}
              onSubmit={async (responses) => {
                await submitMilestoneReview(milestone.id, responses);
                // Move to next milestone or complete
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}
```

### 3.3 Updated Milestone Display
```typescript
// components/goals/milestone-card.tsx
export function MilestoneCard({ milestone }: { milestone: Goal }) {
  const isIdentity = milestone.milestone_type === 'identity';
  
  return (
    <Card className={isIdentity ? 'border-purple-200' : 'border-yellow-200'}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isIdentity ? (
              <Heart className="w-5 h-5 text-purple-600" />
            ) : (
              <Trophy className="w-5 h-5 text-yellow-600" />
            )}
            <CardTitle>{milestone.goal_text}</CardTitle>
          </div>
          
          {isIdentity ? (
            <HealthBadge status={milestone.current_health_status} />
          ) : (
            <ProgressBadge percentage={milestone.current_progress} />
          )}
        </div>
        
        {isIdentity && milestone.next_review_date && (
          <div className="text-sm text-gray-600 mt-2">
            Next review: {format(new Date(milestone.next_review_date), 'EEEE, MMM d')}
          </div>
        )}
      </CardHeader>
    </Card>
  );
}
```

### 3.4 Component Implementation Summary

**Components Created:**
1. ✅ `components/milestones/milestone-review.tsx` - Main review interface with AI questions
2. ✅ `components/milestones/milestone-card.tsx` - Displays milestones with health/progress status
3. ✅ `app/checkin/page.tsx` - Updated to integrate milestone reviews after daily checkin
4. ✅ `components/goals/milestone-creator.tsx` - Updated to include milestone type selection

**Key Features Implemented:**
- ✅ Milestone reviews appear after daily checkin completion
- ✅ Health score calculation and visualization for identity milestones
- ✅ AI-generated questions with loading states and fallbacks
- ✅ Sequential review flow for multiple milestones
- ✅ Type-based styling (purple for identity, yellow for achievement)
- ✅ Review cadence selection for identity milestones
- ✅ Skip option for milestone reviews

## Phase 4: Testing & Polish

### 4.1 Example AI-Generated Questions

**For "Be a good parent" (On-track week):**
- "Your reading streak hit 6 days - which story got the best reaction?"
- "You mentioned phone distraction last week - how did dinner time go?"
- "What's one moment next week you want to be fully present for?"

**For "Be a good parent" (At-risk week):**
- "Despite missing some goals, what parenting win are you proud of?"
- "Tuesday and Thursday were tough - what was different those days?"
- "Which routine needs the most support to succeed next week?"

**For "Be financially responsible" (First week):**
- "You tracked spending 4 out of 7 days - what patterns did you notice?"
- "What purchase decision best reflected your financial values?"
- "What's your biggest financial temptation and how will you handle it?"

**For "Be a thoughtful partner":**
- "Your partner appreciated something specific this week - what was it?"
- "Date night happened but felt rushed - what would make it better?"
- "What conversation have you been postponing that needs to happen?"

## Implementation Timeline

### ✅ Phase 1: Database & Types [COMPLETED]
- Created database migration (`005_add_milestone_types.sql`)
- All TypeScript types defined in `types/goals.ts`

### ✅ Phase 2: API & Backend [COMPLETED]
- Health score calculation (`lib/milestone-health.ts`)
- Review API endpoints (`/api/milestones/reviews`, `/api/milestones/generate-questions`, `/api/milestones/insights`)
- Pinecone integration updated (`lib/pinecone.ts`)
- AI coach integration (`lib/ai-coach.ts`)
- Reflection prompts logic (`lib/reflection-prompts.ts`)

### ✅ Phase 3: UI Components [COMPLETED - Dec 17, 2024]
1. ✅ Created MilestoneReview component with AI-generated questions
2. ✅ Created MilestoneCard component with health/progress badges
3. ✅ Updated checkin page to show milestone reviews after daily checkin
4. ✅ Updated milestone creator with type selection (achievement vs identity)
5. ✅ Added review cadence selection for identity milestones

### 📋 Phase 4: Testing & Polish [2-4 hours]
1. Test weekly review flow
2. Add loading states
3. Handle edge cases
4. Test AI question generation
5. Verify Pinecone storage

## File Structure
```
wenze-app/
├── app/
│   ├── api/
│   │   └── milestones/
│   │       ├── reviews/
│   │       │   └── route.ts ✅ (GET/POST milestone reviews)
│   │       ├── generate-questions/
│   │       │   └── route.ts ✅ (POST AI question generation)
│   │       └── insights/
│   │           └── route.ts ✅ (GET pattern analysis)
│   └── checkin/
│       └── page.tsx ✅ (UPDATE: integrated milestone review flow)
├── components/
│   ├── milestones/
│   │   ├── milestone-review.tsx ✅ (NEW - main review interface)
│   │   └── milestone-card.tsx ✅ (NEW - displays health/progress status)
│   └── goals/
│       └── milestone-creator.tsx ✅ (UPDATE: added type & cadence selection)
├── lib/
│   ├── milestone-health.ts ✅ (NEW)
│   ├── reflection-prompts.ts ✅ (NEW)
│   ├── ai-coach.ts ✅ (NEW)
│   └── pinecone.ts ✅ (UPDATE: add milestone-review type)
├── types/
│   └── goals.ts ✅ (UPDATE: add new types)
└── supabase/
    └── migrations/
        └── 005_add_milestone_types.sql ✅ (NEW)

## Testing Checklist

### Database
- [ ] Migration runs successfully
- [ ] Existing milestones get correct default type
- [ ] Review table constraints work

### API
- [ ] Can fetch milestones due for review
- [ ] Can submit review with reflections
- [ ] AI generates contextual questions
- [ ] Reflections stored in Pinecone
- [ ] Health score calculates correctly

### UI
- [ ] Identity milestones show health badge
- [ ] Achievement milestones show percentage
- [ ] Review prompt appears on correct day
- [ ] Questions load with proper loading state
- [ ] Responses save successfully
- [ ] Can skip review if needed

### AI Integration
- [ ] Questions reference past reflections
- [ ] Questions are specific to performance
- [ ] Fallback questions work if AI fails
- [ ] Coach can reference reflections

## Success Metrics
- Identity milestones show health status instead of percentage
- Weekly reviews trigger appropriately
- Reflection data is stored in both database and Pinecone
- AI coach can reference specific reflection responses in conversations
- AI can identify patterns across multiple weeks of reflections
- Users can see history of reviews with AI-generated insights

## Pinecone Storage Benefits

1. **Pattern Recognition**: AI identifies trends across weeks/months
   - "You've mentioned feeling overwhelmed about parenting 3 weeks in a row"
   - "Your fitness goals improve when you reflect on family motivation"

2. **Contextual Coaching**: Daily check-ins reference weekly reflections
   - "Remember what you said Sunday about wanting more quality time with kids?"
   - "This aligns with your reflection about being more present"

3. **Long-term Memory**: Reflections from months ago remain accessible
   - "Six months ago you said being a good parent meant patience. How has that evolved?"
   - "Your definition of success has shifted since January..."

4. **Cross-Milestone Insights**: Find connections between different identity goals
   - "Your 'good leader' and 'good parent' reflections both mention active listening"
   - "When work milestone is off-track, parenting milestone also suffers"

5. **Accountability Through Memory**: Coach remembers commitments
   - "Last week you said you'd prioritize bedtime stories. How did that go?"
   - "You identified 'phone distraction' as an issue. What changes did you make?"

## Future Enhancements
1. Question effectiveness tracking (which questions get better responses)
2. Trend analysis across multiple reviews
3. Shareable milestone review summaries  
4. Custom review schedules
5. Voice-to-text for easier reflection input
6. Suggested action items based on reflections
7. Pattern recognition across users with similar milestones