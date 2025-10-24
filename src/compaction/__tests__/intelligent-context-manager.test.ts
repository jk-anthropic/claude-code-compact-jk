/**
 * Tests for Intelligent Context Manager
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { IntelligentContextManager } from '../intelligent-context-manager';

describe('IntelligentContextManager', () => {
  let manager: IntelligentContextManager;

  beforeEach(() => {
    manager = new IntelligentContextManager(10000, (text) => text.length / 4);
  });

  describe('Instruction Extraction', () => {
    it('should extract "always" instructions', async () => {
      const messages = [
        {
          role: 'user' as const,
          content: 'Always use TypeScript for new files',
          timestamp: Date.now()
        },
        {
          role: 'assistant' as const,
          content: 'Understood, I will use TypeScript for all new files.',
          timestamp: Date.now()
        }
      ];

      const result = await manager.compact(messages);

      expect(result.preservedContext).toContain('Always use TypeScript');
      expect(result.continuityMetadata.preservedInstructions).toBeGreaterThan(0);
    });

    it('should extract "never" constraints', async () => {
      const messages = [
        {
          role: 'user' as const,
          content: 'Never use var, always use const or let',
          timestamp: Date.now()
        }
      ];

      const result = await manager.compact(messages);

      expect(result.preservedContext).toContain('Never use var');
      expect(result.instructionSummary).toContain('Never use var');
    });

    it('should prioritize corrections', async () => {
      const messages = [
        {
          role: 'assistant' as const,
          content: 'I\'ll use Python for this task',
          timestamp: Date.now()
        },
        {
          role: 'user' as const,
          content: 'No, I meant use TypeScript instead',
          timestamp: Date.now()
        }
      ];

      const result = await manager.compact(messages);

      expect(result.preservedContext).toContain('TypeScript');
      expect(result.continuityMetadata.preservedInstructions).toBeGreaterThan(0);
    });

    it('should extract user preferences', async () => {
      const messages = [
        {
          role: 'user' as const,
          content: 'I prefer concise responses without too much explanation',
          timestamp: Date.now()
        },
        {
          role: 'user' as const,
          content: 'Please always add comments to the code',
          timestamp: Date.now()
        }
      ];

      const result = await manager.compact(messages);

      expect(result.preservedContext).toContain('concise responses');
      expect(result.preservedContext).toContain('add comments');
    });

    it('should consolidate duplicate instructions', async () => {
      const messages = [
        {
          role: 'user' as const,
          content: 'Always use async/await',
          timestamp: Date.now()
        },
        {
          role: 'user' as const,
          content: 'Remember to always use async/await instead of promises',
          timestamp: Date.now() + 1000
        }
      ];

      const result = await manager.compact(messages);

      // Should consolidate to one instruction with frequency 2
      expect(result.instructionSummary).toContain('async/await');
      expect(result.continuityMetadata.preservedInstructions).toBeGreaterThan(0);
    });
  });

  describe('Project Context Extraction', () => {
    it('should extract tech stack references', async () => {
      const messages = [
        {
          role: 'user' as const,
          content: 'We are using React with TypeScript and Redux',
          timestamp: Date.now()
        },
        {
          role: 'assistant' as const,
          content: 'I\'ll set up the React component with TypeScript',
          timestamp: Date.now()
        }
      ];

      const result = await manager.compact(messages);

      expect(result.preservedContext).toContain('React');
      expect(result.preservedContext).toContain('TypeScript');
    });

    it('should extract file references', async () => {
      const messages = [
        {
          role: 'user' as const,
          content: 'Update the file: src/components/Button.tsx',
          timestamp: Date.now()
        },
        {
          role: 'assistant' as const,
          content: 'I\'ve modified Button.tsx as requested',
          timestamp: Date.now()
        }
      ];

      const result = await manager.compact(messages);

      expect(result.preservedContext).toContain('Button.tsx');
    });
  });

  describe('Pattern Learning', () => {
    it('should learn from positive feedback', async () => {
      const messages = [
        {
          role: 'assistant' as const,
          content: 'I\'ve added error handling to the function',
          timestamp: Date.now()
        },
        {
          role: 'user' as const,
          content: 'Perfect! That\'s exactly what I needed',
          timestamp: Date.now()
        }
      ];

      const result = await manager.compact(messages);

      expect(result.preservedContext).toContain('Successful Patterns');
    });

    it('should learn from negative feedback', async () => {
      const messages = [
        {
          role: 'assistant' as const,
          content: 'I\'ve used a class component',
          timestamp: Date.now()
        },
        {
          role: 'user' as const,
          content: 'No, please use functional components instead',
          timestamp: Date.now()
        }
      ];

      const result = await manager.compact(messages);

      expect(result.preservedContext).toContain('functional components');
    });
  });

  describe('Context Compaction', () => {
    it('should preserve recent messages', async () => {
      const messages = [];
      const now = Date.now();

      // Add 50 messages
      for (let i = 0; i < 50; i++) {
        messages.push({
          role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
          content: `Message ${i}`,
          timestamp: now + i * 1000
        });
      }

      const result = await manager.compact(messages);

      // Should preserve recent messages
      expect(result.compactedMessages.length).toBeGreaterThan(0);
      expect(result.compactedMessages[result.compactedMessages.length - 1].content).toContain('Message 4');
    });

    it('should calculate token savings', async () => {
      const messages = Array(100).fill(null).map((_, i) => ({
        role: 'user' as const,
        content: 'This is a long message that contains many tokens and will be compacted',
        timestamp: Date.now() + i
      }));

      const result = await manager.compact(messages);

      expect(result.tokensSaved).toBeGreaterThan(0);
      expect(result.continuityMetadata.contextQuality).toBeGreaterThan(0);
    });

    it('should reserve 5% context for preservation', async () => {
      const manager = new IntelligentContextManager(1000, (text) => text.length);

      const messages = [
        {
          role: 'user' as const,
          content: 'Always follow these important instructions',
          timestamp: Date.now()
        }
      ];

      const result = await manager.compact(messages);

      // Reserved context should be about 50 tokens (5% of 1000)
      const preservedTokens = result.preservedContext.length;
      expect(preservedTokens).toBeLessThanOrEqual(100); // Some buffer
    });
  });

  describe('Context Restoration', () => {
    it('should restore from continuity metadata', async () => {
      const metadata = {
        sessionId: 'test-session',
        previousSessionIds: [],
        totalInteractions: 10,
        preservedInstructions: 5,
        contextQuality: 0.85,
        lastCompactionTime: Date.now()
      };

      const summary = `## User Instructions & Preferences (MUST FOLLOW):
- Always use TypeScript (preference, used 3x)
- Never use var (constraint, used 2x)

## Project Context:
- Type: web
- Stack: React, TypeScript
- Active files: App.tsx, Button.tsx`;

      await manager.restoreFromContinuity(metadata, summary);

      // Should emit context-restored event
      const restoredPromise = new Promise((resolve) => {
        manager.on('context-restored', resolve);
      });

      await manager.restoreFromContinuity(metadata, summary);
      const restored = await restoredPromise;

      expect(restored).toBeDefined();
    });
  });

  describe('Context Quality', () => {
    it('should calculate high quality for good preservation', async () => {
      const messages = [
        {
          role: 'user' as const,
          content: 'Important: Always use TypeScript',
          timestamp: Date.now()
        },
        {
          role: 'user' as const,
          content: 'Never forget to add tests',
          timestamp: Date.now() + 1000
        }
      ];

      const result = await manager.compact(messages);

      expect(result.continuityMetadata.contextQuality).toBeGreaterThan(0.5);
    });
  });
});

describe('Edge Cases', () => {
  it('should handle empty message list', async () => {
    const manager = new IntelligentContextManager();
    const result = await manager.compact([]);

    expect(result.compactedMessages).toEqual([]);
    expect(result.tokensSaved).toBe(0);
  });

  it('should handle very long instructions', async () => {
    const manager = new IntelligentContextManager();
    const longInstruction = 'Always '.repeat(1000);

    const messages = [
      {
        role: 'user' as const,
        content: longInstruction,
        timestamp: Date.now()
      }
    ];

    const result = await manager.compact(messages);

    // Should truncate or handle gracefully
    expect(result.preservedContext.length).toBeLessThan(longInstruction.length);
  });

  it('should handle mixed languages', async () => {
    const manager = new IntelligentContextManager();
    const messages = [
      {
        role: 'user' as const,
        content: 'Always use 日本語 comments',
        timestamp: Date.now()
      },
      {
        role: 'user' as const,
        content: 'Siempre use español for documentation',
        timestamp: Date.now()
      }
    ];

    const result = await manager.compact(messages);

    expect(result.continuityMetadata.preservedInstructions).toBeGreaterThan(0);
  });
});