# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Common Development Commands

### Development
```bash
npm run dev          # Start development server (Next.js)
npm run build        # Build production bundle
npm run start        # Start production server
npm run lint         # Run ESLint
npm run test         # Run Vitest tests
npm run test:ui      # Run Vitest with UI
npm run test:coverage # Run tests with coverage report
```

### Database Migrations
When making database changes:
1. Edit the SQL in `supabase/schema.sql` for the complete schema
2. Create a new migration file in `supabase/migrations/` for incremental changes
3. Run migrations in Supabase SQL Editor in chronological order

For the activities system migration:
```bash
./scripts/run-activities-migration.sh
```

## Architecture Overview

### Tech Stack
- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **UI Components**: shadcn/ui components in `components/ui/`
- **Backend**: Supabase (PostgreSQL with RLS, Auth)
- **AI Integration**: OpenAI GPT-4o-mini for coaching
- **Vector Memory**: Pinecone for semantic search and conversation memory
- **State Management**: React hooks with server components

### Key Architectural Patterns

#### 1. Hierarchical Goal System
- **Milestones**: Long-term goals with target dates (achievement) or ongoing commitments (identity)
- **Goals**: Weekly/monthly targets that contribute to milestones
- **Activities**: Daily actions logged with context that contribute to goal progress
- Progress automatically rolls up: Activities → Goals → Milestones

#### 2. API Route Structure
All API routes in `app/api/` follow REST patterns:
- CRUD operations use standard HTTP verbs (GET, POST, PUT, DELETE)
- Dynamic routes use `[id]` segments
- Routes return JSON responses with appropriate status codes
- All routes require authentication via Supabase middleware

#### 3. Database Design
- Uses Supabase RLS (Row Level Security) for all tables
- UUID primary keys with `uuid_generate_v4()`
- Timestamps use `TIMESTAMP WITH TIME ZONE`
- Junction tables for many-to-many relationships (e.g., `goal_connections`)
- JSONB columns for flexible structured data

#### 4. Component Organization
- **Page components**: In `app/` directory following Next.js App Router conventions
- **Feature components**: Grouped by feature in `components/` (e.g., `components/goals/`, `components/chat/`)
- **Shared UI**: Reusable shadcn components in `components/ui/`
- All components use TypeScript with proper type definitions

#### 5. Type System
- Core types defined in `types/` directory
- Database types match TypeScript interfaces
- Extensive use of union types for enums (e.g., `GoalStatus`, `MilestoneType`)
- Helper types for create/update operations

## Critical Implementation Details

### Authentication Flow
- Middleware in `middleware.ts` protects all routes except `/login` and `/signup`
- Supabase Auth handles user sessions
- User profile extended in `public.users` table

### Goal Progress Calculation
- Activities log actual behavior with timestamps and context
- `goal_activities` table links activities to goals
- Progress calculated in real-time from activity data
- Daily progress cached in `daily_progress` table
- Rollup calculations flow upward through goal hierarchy

### AI Memory System
- All conversations stored with Pinecone vector IDs
- Semantic search enables context-aware responses
- Pattern detection stored in `patterns` table
- Personality level (1-10) affects response tone

### Milestone Reviews
- Identity milestones trigger weekly reflection questions
- Health scores calculated from linked goal performance
- AI generates personalized insights from reflection responses
- Review history tracked for long-term pattern analysis

## Environment Variables Required
```env
NEXT_PUBLIC_SUPABASE_URL=       # Supabase project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=  # Supabase anonymous key
OPENAI_API_KEY=                 # OpenAI API key
PINECONE_API_KEY=               # Pinecone API key
PINECONE_INDEX_NAME=            # Pinecone index name (usually "wenze-memory")
```

## Testing Approach
- Unit tests use Vitest with React Testing Library
- Test files colocated with components (`.test.ts` or `.test.tsx`)
- Mock Supabase client for database tests
- Use `vitest.setup.ts` for global test configuration

## Known Constraints
- Push notifications designed but not implemented (OneSignal integration pending)
- Payment system designed but not implemented (Stripe integration pending)
- Weekly goals currently only work on Mondays
- PWA features (offline mode, install prompt) not yet configured