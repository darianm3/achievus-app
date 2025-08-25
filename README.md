# Acheivus - AI Accountability Coach

A tough-love AI accountability partner with persistent memory that remembers your patterns, conversations, and excuses. Built with Next.js, Supabase, OpenAI, and Pinecone.

## 🎯 Core Features

### Current Implementation
- **Semantic Memory System**: Powered by Pinecone - AI remembers all conversations and check-ins
- **Hierarchical Goal System**: Set long-term milestones with supporting weekly/monthly goals
- **Milestone Types**: Achievement (with target date) vs Identity (ongoing lifestyle) milestones
- **Health Score System**: Identity milestones use health scores instead of percentages
- **Weekly Reflection Reviews**: AI-generated personalized questions for identity milestones
- **Smart Goal Management**: Recurring goals (daily/weekly) automatically appear each day
- **Activities-Based Tracking**: Log actual activities with context, calculate goal progress from real behavior
- **Automatic Progress Rollup**: Activities → Goals → Milestones with real-time calculations
- **AI Milestone Analysis**: Weekly reports with personalized insights and recommendations
- **Evening Planning Sessions**: Focus on tomorrow's priorities with milestone impact preview
- **Catch-Up Review**: Never lose data - confirm what happened on days you missed
- **AI Personality System**: Adjustable coaching style from gentle (1) to savage (10)
- **Pattern Detection**: Tracks excuses, behavioral patterns, and activity sequences
- **Predictive Analytics**: On-track/behind indicators for long-term success
- **Chat Interface**: Dedicated chat page with full conversation history and context
- **Mobile-First Design**: Responsive UI optimized for daily use

### Unique Approach
- **Recurring Goals Always Present**: Your daily habits are always there, no need to re-select
- **Focus Marking**: Evening planning highlights which goals to prioritize tomorrow
- **Zero Confirmation**: Missed days require explicit confirmation (including failures)
- **Honest Tracking**: Encourages logging actual behavior, even when goals weren't met

## 🛠 Tech Stack

- **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui
- **Backend**: Supabase (PostgreSQL + Auth + RLS)
- **AI**: OpenAI GPT-4o-mini for coaching conversations
- **Memory**: Pinecone vector database for semantic search and pattern recognition
- **Auth**: Supabase Auth with email/password
- **Deployment**: Vercel-ready

## 📁 Project Structure

```
acheivus-app/
├── app/                    # Next.js app router pages
│   ├── api/               # API routes
│   │   ├── activities/   # Activity logging & history
│   │   ├── activity-types/ # Activity type management
│   │   ├── chat/         # AI chat endpoint
│   │   ├── checkin/      # Check-in & missed days
│   │   ├── goals/        # Goal CRUD & activity linking
│   │   ├── planning/     # Planning & auto-populate
│   │   └── progress/     # Progress calculation
│   ├── page.tsx          # Home (dashboard)
│   ├── activities/       # Activity tracking dashboard
│   ├── chat/             # AI chat with memory
│   ├── goals/            # Goal management
│   ├── planning/         # Evening planning
│   ├── checkin/          # Daily check-in
│   └── settings/         # User settings
├── components/            
│   ├── activities/       # Activity logger, history, progress
│   ├── chat/             # AI chat interface
│   ├── checkin/          # Catch-up review
│   ├── goals/            # Goal forms & lists
│   ├── planning/         # Goal trackers & quick-add
│   └── ui/               # Reusable shadcn components
├── lib/                  
│   └── supabase/         # Database clients
├── supabase/             
│   ├── schema.sql        # Complete database schema
│   └── migrations/       # Schema updates
└── types/                # TypeScript definitions
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn
- Supabase account
- OpenAI API key

### Environment Variables

Create a `.env.local` file:

```env
# Supabase (required)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# OpenAI (required)
OPENAI_API_KEY=your_openai_api_key

# App URL (optional, defaults to localhost:3000)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Installation

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd acheivus-app

# 2. Install dependencies
npm install

# 3. Set up Supabase database
# - Create a new Supabase project
# - Go to SQL Editor in Supabase dashboard
# - Run the entire contents of supabase/schema.sql
# - Run migration files in order from supabase/migrations/
# - Run the activities system migration:
#   ./scripts/run-activities-migration.sh

# 4. Configure environment variables
# - Copy .env.local.example to .env.local (or create it)
# - Add your Supabase and OpenAI credentials

# 5. Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the app.

## 📊 Database Schema

The app uses these main tables:
- `users` - User profiles with personality settings
- `goals` - Hierarchical goals with milestone types and review cadences
- `goal_connections` - Many-to-many relationships between goals and milestones
- `milestone_progress` - Daily progress tracking for long-term goals
- `milestone_reviews` - Weekly reflection responses with health scores
- `activity_types` - Catalog of 19 pre-defined activity types
- `activities` - Logged activities with context notes, mood, location
- `goal_activities` - Links between goals and activities/categories
- `daily_progress` - Cached progress calculations
- `activity_patterns` - Detected patterns from activity sequences
- `checkins` - Daily planning and completion tracking
- `conversations` - AI chat history
- `patterns` - Detected behavioral patterns
- `notifications` - Reminder schedules (UI only currently)

See `supabase/schema.sql` for the complete schema with RLS policies.

## 🔑 Key Workflows

### Setting Up Long-term Goals
1. **Create Milestones**: Choose between:
   - **Achievement**: Traditional goals with target dates ("Complete an Ironman")
   - **Identity**: Ongoing lifestyle commitments ("Be a good parent")
2. **Connect Goals**: Link your weekly/monthly goals to contribute to milestones
3. **Track Progress**: 
   - Achievement milestones show percentage complete
   - Identity milestones show health score (on-track/at-risk/off-track)
4. **Weekly Reflections**: Identity milestones trigger AI-powered reflection questions
5. **Get AI Insights**: Generate weekly reports with personalized recommendations

### Daily Flow
1. **Morning**: 
   - See all recurring goals + any special goals for today
   - View milestone progress widget showing long-term impact
2. **Throughout Day**: 
   - Log activities as they happen (2-tap quick log)
   - Add optional context notes for AI pattern detection
   - See real-time progress calculated from activities
3. **Evening Planning** (8-9 PM): 
   - Review activity patterns and insights
   - See how tomorrow's goals impact milestones
   - Mark which recurring goals to focus on tomorrow
   - Add special one-time goals for tomorrow
4. **Evening Check-in**: 
   - Review what you actually accomplished
   - See milestone impact from today's completions

### Missed Days Catch-Up
When you haven't used the app for a few days:
1. **Alert**: Orange card appears showing missed days
2. **Review**: Step through each missed day
3. **Confirm**: Mark what you actually did (or didn't do)
4. **Learn**: AI coach sees the full picture for better accountability

### Goal Types & Hierarchy
- **Milestones**: Long-term ambitious goals with target dates (Run an Ironman)
- **Goals**: Weekly/monthly targets that support milestones
- **Activities**: Daily actions that contribute to goal completion
- **Binary**: Yes/No goals (Did you exercise?)
- **Maximize**: Reach a target (Drink 8 glasses of water)
- **Minimize**: Stay under a limit (No more than 2 drinks)
- **Activity-Based Progress**: Goals track progress from logged activities
- **Automatic Rollup**: Progress flows up from activities → goals → milestones

## 🧪 Development

```bash
# Development server with hot reload
npm run dev

# Type checking
npm run type-check

# Linting
npm run lint

# Build for production
npm run build

# Start production server
npm start
```

## 📝 API Endpoints

### Core APIs
- `POST /api/chat` - AI coaching conversations
- `GET/POST /api/goals` - Goal management
- `GET/POST/DELETE /api/goals/[id]/activities` - Link activities to goals
- `POST /api/activities/log` - Log new activities
- `GET /api/activities/today` - Today's activities
- `GET /api/activities/history` - Activity history with patterns
- `GET /api/progress/today` - Real-time goal progress
- `GET /api/progress/week` - Weekly progress breakdown
- `GET/POST /api/planning` - Planning sessions
- `POST /api/planning/auto-populate` - Auto-add recurring goals
- `GET/POST /api/checkin` - Daily check-ins
- `GET /api/checkin/missed-days` - Detect missed days
- `GET/POST /api/milestones/reviews` - Milestone review management
- `POST /api/milestones/generate-questions` - AI reflection questions
- `GET /api/milestones/insights` - Pattern analysis from reflections

## 🚧 Known Limitations

### Currently Not Implemented
- **Push Notifications**: Reminder times are stored but not sent
- **Pinecone Memory**: No semantic search or long-term memory yet
- **Payment System**: No Stripe integration
- **PWA Features**: No offline mode or install prompt
- **Weekly Goals**: Set to Monday only (not configurable)

### In Progress
- Background job processing for notifications
- Advanced pattern detection algorithms
- Cross-category behavioral insights

## 🛤 Roadmap

### Next Up
1. **OneSignal Integration** - Push notifications
2. **Pinecone Vector DB** - Semantic memory system
3. **Stripe Payments** - Subscription management
4. **PWA Configuration** - Offline support & installability

### Future
- React Native mobile app
- Advanced analytics dashboard
- Team/group accountability features
- Integration with fitness trackers

## 🤝 Contributing

This project is in active development. Key areas needing work:
- Push notification implementation
- Vector database for memory
- Testing suite setup
- Performance optimizations

## 📄 License

Private - All rights reserved

## 🔗 Resources

- [Software Design Document](./docs/SDD.md) - Complete design specs (updated)
- [Milestone Review Implementation](./docs/MILESTONE-REVIEW-IMPLEMENTATION.md) - Identity milestones & weekly reflections
- [Phase 4 Testing Guide](./docs/PHASE-4-TESTING-GUIDE.md) - Testing milestone reviews
- [Activities System Guide](./docs/ACTIVITIES_SYSTEM_README.md) - Activity tracking implementation
- [Activities Migration Plan](./docs/ACTIVITIES_MIGRATION_PLAN.md) - Migration strategy
- [Database Schema](./supabase/schema.sql) - Complete SQL schema
- [Supabase Docs](https://supabase.com/docs)
- [Next.js Docs](https://nextjs.org/docs)
- [shadcn/ui](https://ui.shadcn.com)

---

Built with tough love 💪 for people who need real accountability