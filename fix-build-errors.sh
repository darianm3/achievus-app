#!/bin/bash

# Fix React unescaped entities
echo "Fixing React unescaped entities..."

# Fix apostrophes in JSX
find app components -name "*.tsx" -type f -exec sed -i '' "s/\([>\"]\)\([^<]*\)'\([^<]*\)\([<\"]\)/\1\2\&apos;\3\4/g" {} \;

# Fix quotes in JSX 
find app components -name "*.tsx" -type f -exec sed -i '' 's/""/\&quot;\&quot;/g' {} \;

echo "Fixed React unescaped entities"