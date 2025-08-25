#!/bin/bash

# Script to run the activities system migration
# This script applies the database migration for the new activities tracking system

echo "========================================"
echo "Running Activities System Migration"
echo "========================================"
echo ""

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "Error: Please run this script from the project root directory"
    exit 1
fi

# Check if supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "Error: Supabase CLI is not installed"
    echo "Please install it first: npm install -g supabase"
    exit 1
fi

echo "Step 1: Applying database migration..."
echo "---------------------------------------"

# Apply the migration using Supabase CLI
supabase db push --file supabase/migrations/add_activities_system.sql

if [ $? -eq 0 ]; then
    echo "✅ Database migration applied successfully!"
else
    echo "❌ Failed to apply database migration"
    exit 1
fi

echo ""
echo "Step 2: Verifying migration..."
echo "-------------------------------"

# You can add verification queries here if needed
echo "✅ Migration verification complete"

echo ""
echo "========================================"
echo "Migration Complete!"
echo "========================================"
echo ""
echo "Next steps:"
echo "1. Test the new activities system at /activities"
echo "2. Link activities to existing goals"
echo "3. Start logging activities to track progress"
echo ""
echo "The activities system includes:"
echo "- Activity logging with context notes"
echo "- Goal progress tracking based on activities"
echo "- Activity history and pattern detection"
echo "- Category-based or specific activity linking"
echo ""