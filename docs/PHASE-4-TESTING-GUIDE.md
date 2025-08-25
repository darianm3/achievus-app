# Phase 4 Testing Guide - Milestone Reviews

## Overview
This guide provides comprehensive testing options for Phase 4 (Daily Check-ins with Milestone Reviews) without waiting for weekly reflection time.

## Testing Options

### 1. Interactive Test Page
**Path:** `/test-milestone-review`

Navigate to `http://localhost:3000/test-milestone-review` to access an interactive test page with:

- **Three Test Scenarios:**
  - ✅ **On-Track Parent** - High-performing identity milestone
  - ⚠️ **At-Risk Finance** - Medium-performing identity milestone  
  - 🔴 **Off-Track Partner** - Low-performing identity milestone

- **Features to Test:**
  - Health score calculation based on linked goal performance
  - AI-generated reflection questions (with fallback if API fails)
  - Review submission flow
  - Different UI states based on health status
  - API endpoint testing buttons

### 2. Unit Tests
**Run Command:** `npm test`

The test suite covers:
- Health score calculations with various performance levels
- Custom weight application for goals
- Status determination (on-track/at-risk/off-track)
- Performance calculation for different time periods
- Edge cases and error handling

**Test Commands:**
```bash
# Run tests once
npm test -- --run

# Run tests in watch mode
npm test

# Run tests with UI
npm test:ui

# Generate coverage report
npm test:coverage
```

## Key Components to Test

### Health Score Calculation (`lib/milestone-health.ts`)
- Calculates weighted average of linked goal performance
- Returns status: on-track (≥80%), at-risk (50-79%), off-track (<50%)
- Handles daily, weekly, and one-time goals

### Milestone Review Component (`components/milestones/milestone-review.tsx`)
- Displays current health status
- Shows linked goals with performance metrics
- Generates personalized AI questions
- Handles reflection submission

### API Endpoints
1. **GET `/api/milestones/reviews`** - Fetches milestones due for review
2. **POST `/api/milestones/generate-questions`** - Generates AI reflection questions
3. **POST `/api/milestones/reviews`** - Submits review with reflections

## Test Scenarios

### Scenario 1: On-Track Parent (85% health)
- Daily reading: 6/7 days completed
- Family dinner: 5/7 days completed  
- One-on-one time: 1/1 week completed

**Expected Questions:**
- "Your reading streak hit 6 days - which story got the best reaction?"
- "You mentioned phone distraction last week - how did dinner time go?"
- "What's one moment next week you want to be fully present for?"

### Scenario 2: At-Risk Finance (50% health)
- Track spending: 3/7 days completed
- Review budget: 0/1 week completed
- Save 10%: 1/1 week completed

**Expected Questions:**
- "You tracked spending 4 out of 7 days - what patterns did you notice?"
- "Tuesday and Thursday were tough - what was different those days?"
- "Which routine needs the most support to succeed next week?"

### Scenario 3: Off-Track Partner (15% health)
- Daily check-in: 1/7 days completed
- Date night: 0/1 week completed
- Appreciation gesture: 0/1 week completed

**Expected Questions:**
- "Despite missing some goals, what relationship win are you proud of?"
- "What got in the way this week and how can you address it?"
- "What's the smallest step you can take tomorrow to reconnect?"

## Testing Checklist

### UI Testing
- [ ] Navigate to `/test-milestone-review`
- [ ] Test all three scenarios (on-track, at-risk, off-track)
- [ ] Verify health badges display correct colors/icons
- [ ] Check AI question generation (should take 2-3 seconds)
- [ ] Submit reflections and verify data capture
- [ ] Test skip functionality
- [ ] Verify responsive design on mobile

### API Testing
- [ ] Click "Test API Endpoints" button on test page
- [ ] Verify `/api/milestones/reviews` returns expected structure
- [ ] Verify `/api/milestones/generate-questions` returns 3 questions
- [ ] Check API error handling with invalid data

### Unit Testing
- [ ] Run `npm test` - all tests should pass
- [ ] Review coverage report with `npm test:coverage`
- [ ] Add new test cases for edge scenarios

### Integration Testing (Manual)
1. Create an identity milestone in the main app
2. Add linked goals with various frequencies
3. Complete daily check-ins for a week
4. Verify milestone review appears on Sunday
5. Complete reflection and verify storage

## Mock Data Structure

The test page uses mock data that mirrors production structure:

```typescript
{
  milestone: {
    id: string,
    goal_text: string,
    milestone_type: 'identity',
    review_cadence: 'weekly',
    success_criteria: {
      goal_weights: { [goalId]: number }
    }
  },
  linkedGoals: [{
    id: string,
    goal_text: string,
    frequency: 'daily' | 'weekly',
    completion_history: boolean[] // Last 7 days
  }]
}
```

## Troubleshooting

### Common Issues

1. **AI Questions Not Loading**
   - Check OpenAI API key is configured
   - Fallback questions should appear after 5 seconds
   - Check console for API errors

2. **Health Score Incorrect**
   - Verify goal completion data is accurate
   - Check weight calculations in success_criteria
   - Review time period calculations

3. **Test Page Not Loading**
   - Ensure dev server is running: `npm run dev`
   - Clear browser cache
   - Check for TypeScript errors: `npm run build`

## Next Steps

After testing Phase 4:
1. Apply database migration in production
2. Deploy API endpoints
3. Enable feature flag for milestone reviews
4. Monitor user engagement metrics
5. Gather feedback on AI question quality