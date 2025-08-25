# Acheivus - Quick Setup Guide

## 🚀 Quick Start (5 minutes)

### 1. Clone & Install
```bash
git clone <your-repo-url>
cd acheivus-app
npm install
```

### 2. Set up Supabase
1. Create account at [supabase.com](https://supabase.com)
2. Create new project
3. Go to SQL Editor
4. Run the entire `supabase/schema.sql` file
5. Run migration files from `supabase/migrations/` in order:
   - `add_activities_system.sql` (activities tracking)
   - `003_add_goal_hierarchy.sql` (milestone system)

### 3. Set up Pinecone (for Memory System)
1. Create free account at [pinecone.io](https://www.pinecone.io)
2. Create a new index with:
   - Name: `wenze-memory`
   - Dimension: `1536`
   - Metric: `cosine`
   - Cloud: `AWS`
   - Region: `us-east-1`
3. Get your API key from Pinecone dashboard

### 4. Configure Environment
Create `.env.local`:
```env
# From Supabase project settings > API
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJ...

# From OpenAI platform.openai.com/api-keys
OPENAI_API_KEY=sk-...

# From Pinecone dashboard
PINECONE_API_KEY=pcsk_...
PINECONE_INDEX_NAME=wenze-memory
```

### 5. Run the App
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## ✅ First Time Setup Checklist

### After Starting the App:
1. **Sign Up** - Create your account
2. **Create Long-term Milestones** - Go to `/goals` and:
   - Click "Create Long-term Milestone"
   - Add ambitious goals like "Complete an Ironman" or "Get 6-pack abs"
   - Set target dates for accountability
3. **Create Supporting Goals** - Add:
   - Daily recurring goals (exercise, water intake)
   - Weekly goals (meal prep, long runs)
   - One-time goals (specific projects)
4. **Connect Goals to Milestones** - Click the trophy icon on any goal to link it
5. **Set Personality** - Go to `/settings` and adjust AI coach personality (1-10)
6. **Evening Planning** - Go to `/planning` to:
   - See milestone impact preview
   - Mark focus goals for tomorrow
   - Add special one-time tasks
7. **Track Progress** - Use home page to:
   - Track goals throughout the day
   - View milestone progress widget
   - Log activities that contribute to goals
8. **Evening Check-in** - Go to `/checkin` to:
   - Review what you accomplished
   - See milestone impact from today's completions
   - Your check-in data is stored in Pinecone for pattern recognition
9. **Generate AI Reports** - On `/goals` Milestones tab:
   - Click "Generate AI Analysis" for personalized insights

## 🎯 Key Features to Test

### Milestone & Goal Hierarchy
- Create long-term milestones with target dates
- Link multiple goals to each milestone
- View automatic progress rollup (activities → goals → milestones)
- Generate AI analysis reports for each milestone
- See on-track/behind predictions

### Goal Management
- Create goals with different types (binary, maximize, minimize)
- Set recurring frequencies (daily, weekly, one-time)
- Add motivation and previous attempts
- Connect goals to multiple milestones

### Daily Workflow
- Morning: See all recurring goals + milestone progress widget
- Throughout day: Track progress with visual trackers
- Activities automatically contribute to milestone progress
- Evening: Plan tomorrow's focus areas with milestone impact preview
- Night: Check-in on actual accomplishments and see milestone boost

### Catch-Up System
- Skip using the app for 2 days
- Return to see catch-up prompt
- Confirm what you actually did (including zeros/failures)

### AI Coach with Memory
- Chat with AI on `/chat` page (remembers all past conversations)
- AI recalls previous discussions and patterns automatically
- Test different personality levels (1 = gentle, 10 = savage)
- Ask about your goals and get accountability
- AI connects daily actions to long-term milestone success
- Generate weekly milestone reports with personalized insights
- Memory system powered by Pinecone vector database

## 🔧 Troubleshooting

### Common Issues:

**"Unauthorized" errors**
- Check your Supabase URL and anon key in `.env.local`
- Make sure you're logged in

**AI not responding**
- Verify your OpenAI API key is correct
- Check you have credits in your OpenAI account

**Memory not working**
- Verify Pinecone API key is set in `.env.local`
- Check Pinecone dashboard that index exists with dimension 1536
- Look for console errors about Pinecone in browser/terminal

**Goals not showing**
- Make sure you've created goals in `/goals`
- Check that goals are marked as "active" status
- For recurring goals, set frequency to "daily" or "weekly"

**Database errors**
- Ensure you ran the complete `schema.sql` file
- Check Supabase dashboard for any RLS policy issues
- Run migrations in order

### Reset Everything:
```sql
-- In Supabase SQL Editor (DANGER: Deletes all data!)
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
-- Then re-run schema.sql
```

## 📊 Understanding the Data Flow

1. **Milestone Creation** → Stored in `goals` table with `goal_level='milestone'`
2. **Goal Connections** → Links stored in `goal_connections` table
3. **Activity Logging** → Stored in `activities` table
4. **Progress Rollup** → Activities → `daily_progress` → `milestone_progress`
5. **Evening Planning** → Creates/updates `checkins` with milestone impact
6. **Daily Tracking** → Updates progress in real-time at all levels
7. **Evening Check-in** → Saves completions with milestone contribution
8. **AI Analysis** → Generates reports using all progress data
9. **Pattern Detection** → Analyzed and stored in `patterns` table

## 🛠 Development Tips

### Make Changes:
- UI Components: `/components/ui/` (shadcn components)
- Pages: `/app/` (Next.js app router)
- API Routes: `/app/api/`
- Database: `/supabase/schema.sql`

### Add New Features:
1. Create API route in `/app/api/`
2. Add UI component in `/components/`
3. Create page in `/app/` if needed
4. Update database schema if required

### Testing:
```bash
# Type checking
npm run type-check

# Linting
npm run lint

# Build test
npm run build
```

## 🚫 Known Limitations

These features are designed but not yet implemented:
- Push notifications (OneSignal integration pending)
- Payment processing (Stripe integration pending)
- PWA features (manifest and service worker pending)
- Weekly goals only work on Mondays currently

✅ Recently Completed:
- **Semantic memory system via Pinecone** - AI remembers all conversations
- Hierarchical goal system with milestones
- Automatic progress rollup calculations
- AI milestone analysis and reports
- Milestone impact tracking in planning/check-in
- Goal-to-milestone connection interface
- Chat page with persistent memory

## 📚 Additional Resources

- [Full README](./README.md) - Complete documentation
- [SDD](./docs/SDD.md) - Original design document
- [Database Schema](./supabase/schema.sql) - Complete SQL
- [Supabase Docs](https://supabase.com/docs)
- [Next.js Docs](https://nextjs.org/docs)

---

Need help? Check the full README or open an issue!