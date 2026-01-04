#!/bin/bash
# Script to test @agentkit/react against React 19
# Run from repository root: ./scripts/test-react-19.sh

set -e

echo "Testing @agentkit/react with React 19..."

# Save current dependencies
cd packages/react
cp package.json package.json.bak

# Install React 19
echo "Installing React 19..."
pnpm add -D react@^19.0.0 react-dom@^19.0.0 @types/react@^19.0.0 @types/react-dom@^19.0.0 --ignore-workspace

# Run tests
echo "Running tests..."
pnpm test

# Restore original dependencies
echo "Restoring React 18..."
mv package.json.bak package.json
pnpm install --ignore-workspace

echo "React 19 testing complete!"
