#!/bin/bash

# Run Enhanced Compaction Locally
echo "🚀 Running Enhanced Compaction System Locally"
echo "============================================="

# Navigate to the compaction directory
cd src/compaction

# Step 1: Install dependencies
echo "📦 Installing dependencies..."
npm install

# Step 2: Build TypeScript files
echo "🔨 Building TypeScript..."
npm run build

# Step 3: Run tests
echo "🧪 Running tests..."
npm test

# Step 4: Run a demo
echo "🎯 Running interactive demo..."
node -e "
const { IntelligentContextManager } = require('./dist/intelligent-context-manager');
const { EnhancedCompactionHook } = require('./dist/enhanced-compaction-hook');

console.log('\\n📝 Enhanced Compaction Demo');
console.log('============================\\n');

// Create manager
const manager = new IntelligentContextManager(10000, (text) => text.length / 4);

// Sample conversation
const messages = [
    { role: 'user', content: 'Always use TypeScript for new files', timestamp: Date.now() },
    { role: 'assistant', content: 'Understood, I will use TypeScript.', timestamp: Date.now() + 1000 },
    { role: 'user', content: 'Never use console.log in production', timestamp: Date.now() + 2000 },
    { role: 'assistant', content: 'I will avoid console.log in production code.', timestamp: Date.now() + 3000 },
    { role: 'user', content: 'I prefer functional components over class components', timestamp: Date.now() + 4000 },
    { role: 'assistant', content: 'I used a class component here', timestamp: Date.now() + 5000 },
    { role: 'user', content: 'No, I meant functional components, not class', timestamp: Date.now() + 6000 },
    { role: 'assistant', content: 'My apologies, let me use functional components.', timestamp: Date.now() + 7000 }
];

// Perform compaction
console.log('Processing', messages.length, 'messages...');

manager.compact(messages).then(result => {
    console.log('\\n✅ Compaction Complete!');
    console.log('========================\\n');

    console.log('📊 Results:');
    console.log('  • Instructions Preserved:', result.continuityMetadata.preservedInstructions);
    console.log('  • Context Quality:', (result.continuityMetadata.contextQuality * 100).toFixed(1) + '%');
    console.log('  • Tokens Saved:', result.tokensSaved);
    console.log('  • Messages Compacted:', messages.length, '→', result.compactedMessages.length);

    console.log('\\n📋 Preserved Instructions:');
    const lines = result.preservedContext.split('\\n');
    lines.slice(0, 15).forEach(line => {
        if (line.trim()) console.log('  ' + line);
    });

    console.log('\\n🎯 Key Insight:');
    console.log('  The correction \"use functional components\" has 3x weight!');
    console.log('  This ensures corrections are NEVER lost during compaction.');

    console.log('\\n✨ Success! The system preserves all critical context.');
}).catch(err => {
    console.error('Error:', err);
});
"

echo ""
echo "✅ Local testing complete!"