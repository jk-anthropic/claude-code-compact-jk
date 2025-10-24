/**
 * Enhanced Compaction Hook for Claude Code
 * Integrates intelligent context preservation with existing compaction flow
 */

import { IntelligentContextManager } from './intelligent-context-manager';
import type {
  PreCompactHookInput,
  HookJSONOutput,
  SDKMessage,
  SDKCompactBoundaryMessage
} from './sdk-types';

interface CompactionConfig {
  enableIntelligentContext: boolean;
  reservedContextRatio: number;
  maxInstructionsToPreserve: number;
  contextQualityThreshold: number;
  autoCompactThreshold: number;
  preserveToolCalls: boolean;
  preserveCodeEdits: boolean;
}

interface SessionStorage {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

class EnhancedCompactionHook {
  private contextManager: IntelligentContextManager;
  private config: CompactionConfig;
  private storage: SessionStorage;
  private sessionMetrics: Map<string, SessionMetrics> = new Map();

  constructor(
    config: Partial<CompactionConfig> = {},
    storage: SessionStorage
  ) {
    this.config = {
      enableIntelligentContext: true,
      reservedContextRatio: 0.05,
      maxInstructionsToPreserve: 50,
      contextQualityThreshold: 0.7,
      autoCompactThreshold: 0.8,
      preserveToolCalls: true,
      preserveCodeEdits: true,
      ...config
    };

    this.storage = storage;
    this.contextManager = new IntelligentContextManager(
      200000, // Adjust based on model
      this.estimateTokens.bind(this)
    );

    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    this.contextManager.on('compaction-complete', async (result) => {
      // Store compaction result for future sessions
      await this.storage.set(
        `compaction_${result.continuityMetadata.sessionId}`,
        JSON.stringify(result)
      );

      // Update metrics
      const metrics = this.sessionMetrics.get(result.continuityMetadata.sessionId) || this.createMetrics();
      metrics.compactionCount++;
      metrics.totalTokensSaved += result.tokensSaved;
      metrics.lastCompactionTime = Date.now();
      this.sessionMetrics.set(result.continuityMetadata.sessionId, metrics);
    });

    this.contextManager.on('context-restored', async (context) => {
      console.log('[Enhanced Compaction] Context restored successfully:', {
        instructions: context.instructionMemory.length,
        patterns: context.learnedPatterns.length,
        sessionId: context.sessionId
      });
    });
  }

  /**
   * Pre-compact hook handler
   */
  async handlePreCompact(
    input: PreCompactHookInput,
    messages: SDKMessage[]
  ): Promise<HookJSONOutput> {
    console.log('[Enhanced Compaction] Starting intelligent compaction:', {
      trigger: input.trigger,
      messageCount: messages.length,
      sessionId: input.session_id
    });

    try {
      // Convert SDK messages to our format
      const formattedMessages = this.convertMessages(messages);

      // Check for previous session context
      const previousContext = await this.loadPreviousContext(input.session_id);
      if (previousContext) {
        await this.contextManager.restoreFromContinuity(
          previousContext.continuityMetadata,
          previousContext.preservedContext
        );
      }

      // Perform intelligent compaction
      const result = await this.contextManager.compact(formattedMessages);

      // Validate context quality
      if (result.continuityMetadata.contextQuality < this.config.contextQualityThreshold) {
        console.warn('[Enhanced Compaction] Low context quality detected:', result.continuityMetadata.contextQuality);

        // Fall back to standard compaction if quality is too low
        if (input.trigger === 'auto') {
          return {
            continue: false,
            stopReason: 'Context quality below threshold, deferring compaction'
          };
        }
      }

      // Create enhanced compact boundary message
      const boundaryMessage = this.createEnhancedBoundaryMessage(result, input.trigger);

      // Store context for future sessions
      await this.storeCompactionResult(input.session_id, result);

      // Return enhanced context as system message
      return {
        continue: true,
        additionalMessages: [
          {
            role: 'system',
            content: this.formatEnhancedContext(result),
            metadata: {
              type: 'enhanced_context',
              quality: result.continuityMetadata.contextQuality,
              preservedInstructions: result.continuityMetadata.preservedInstructions,
              tokensSaved: result.tokensSaved
            }
          }
        ],
        metadata: {
          enhanced: true,
          contextQuality: result.continuityMetadata.contextQuality,
          instructionsPreserved: result.continuityMetadata.preservedInstructions
        }
      };
    } catch (error) {
      console.error('[Enhanced Compaction] Error during compaction:', error instanceof Error ? error.message : error);

      // Fall back to standard compaction
      return {
        continue: true,
        metadata: {
          enhanced: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  private convertMessages(sdkMessages: SDKMessage[]): any[] {
    return sdkMessages
      .filter(msg => msg.type !== 'system' || msg.subtype !== 'compact_boundary')
      .map(msg => {
        const role = msg.type === 'user' ? 'user' : msg.type === 'assistant' ? 'assistant' : 'system';

        return {
          role,
          content: this.extractContent(msg),
          timestamp: msg.timestamp || Date.now(),
          metadata: {
            toolCalls: this.extractToolCalls(msg),
            importance: this.calculateImportance(msg),
            category: this.categorizeMessage(msg)
          }
        };
      });
  }

  private extractContent(msg: SDKMessage): string {
    if (typeof msg.content === 'string') {
      return msg.content;
    }

    if (Array.isArray(msg.content)) {
      return msg.content
        .map((block: any) => {
          if (block.type === 'text') {
            return block.text;
          } else if (block.type === 'tool_use') {
            return `[Tool: ${block.name}]`;
          } else if (block.type === 'tool_result') {
            return `[Tool Result: ${block.tool_use_id}]`;
          }
          return '';
        })
        .join('\n');
    }

    return '';
  }

  private extractToolCalls(msg: SDKMessage): any[] {
    if (!Array.isArray(msg.content)) return [];

    return msg.content
      .filter((block: any) => block.type === 'tool_use')
      .map((block: any) => ({
        name: block.name,
        input: block.input,
        id: block.id
      }));
  }

  private calculateImportance(msg: SDKMessage): number {
    let importance = 1;

    const content = this.extractContent(msg);

    // User corrections are most important
    if (msg.type === 'user' && /no,?\s*(?:i meant|actually)|wrong/i.test(content)) {
      importance = 5;
    }
    // Instructions are very important
    else if (msg.type === 'user' && /always|never|don't|remember|important/i.test(content)) {
      importance = 4;
    }
    // Tool results are important for context
    else if (this.extractToolCalls(msg).length > 0) {
      importance = 3;
    }
    // Code edits are important
    else if (content.includes('```') || content.includes('Edit') || content.includes('Write')) {
      importance = 3;
    }

    return importance;
  }

  private categorizeMessage(msg: SDKMessage): string {
    const content = this.extractContent(msg);

    if (content.includes('Edit') || content.includes('Write')) {
      return 'code_edit';
    } else if (content.includes('Bash') || content.includes('command')) {
      return 'command';
    } else if (/always|never|prefer|want/.test(content)) {
      return 'instruction';
    } else if (/\?/.test(content)) {
      return 'question';
    }

    return 'general';
  }

  private createEnhancedBoundaryMessage(result: any, trigger: 'manual' | 'auto'): SDKCompactBoundaryMessage {
    return {
      type: 'system',
      subtype: 'compact_boundary',
      compact_metadata: {
        trigger,
        pre_tokens: result.tokensSaved,
        enhanced: true,
        quality: result.continuityMetadata.contextQuality,
        preservedInstructions: result.continuityMetadata.preservedInstructions,
        sessionContinuity: result.continuityMetadata.sessionId
      },
      timestamp: Date.now()
    };
  }

  private formatEnhancedContext(result: any): string {
    const header = `🧠 Enhanced Context Preservation Active
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Context Quality: ${(result.continuityMetadata.contextQuality * 100).toFixed(1)}%
Instructions Preserved: ${result.continuityMetadata.preservedInstructions}
Tokens Optimized: ${result.tokensSaved.toLocaleString()}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

`;

    return header + result.preservedContext;
  }

  private async loadPreviousContext(sessionId: string): Promise<any | null> {
    try {
      // Look for recent compaction results
      const recentKey = await this.findMostRecentCompaction(sessionId);
      if (!recentKey) return null;

      const data = await this.storage.get(recentKey);
      if (!data) return null;

      return JSON.parse(data);
    } catch (error) {
      console.error('[Enhanced Compaction] Failed to load previous context:', error);
      return null;
    }
  }

  private async findMostRecentCompaction(currentSessionId: string): Promise<string | null> {
    // In a real implementation, this would query storage for recent compactions
    // For now, we'll just check for the previous session
    const previousKey = `compaction_previous_${currentSessionId}`;
    const exists = await this.storage.get(previousKey);
    return exists ? previousKey : null;
  }

  private async storeCompactionResult(sessionId: string, result: any): Promise<void> {
    try {
      const key = `compaction_${sessionId}_${Date.now()}`;
      await this.storage.set(key, JSON.stringify(result));

      // Also store as "previous" for quick access
      await this.storage.set(`compaction_previous_${sessionId}`, JSON.stringify(result));
    } catch (error) {
      console.error('[Enhanced Compaction] Failed to store compaction result:', error);
    }
  }

  private estimateTokens(text: string): number {
    // More accurate token estimation
    // Rough estimate: 1 token ≈ 4 characters for English text
    // Adjust for code (more tokens) and natural language
    const hasCode = text.includes('```') || text.includes('function') || text.includes('import');
    const ratio = hasCode ? 3 : 4;
    return Math.ceil(text.length / ratio);
  }

  private createMetrics(): SessionMetrics {
    return {
      compactionCount: 0,
      totalTokensSaved: 0,
      averageContextQuality: 0,
      instructionsPreserved: [],
      lastCompactionTime: 0
    };
  }

  /**
   * Get session metrics for monitoring
   */
  getSessionMetrics(sessionId: string): SessionMetrics | undefined {
    return this.sessionMetrics.get(sessionId);
  }

  /**
   * Clear old session data
   */
  async cleanupOldSessions(daysToKeep: number = 7): Promise<void> {
    const cutoffTime = Date.now() - (daysToKeep * 24 * 60 * 60 * 1000);

    for (const [sessionId, metrics] of this.sessionMetrics) {
      if (metrics.lastCompactionTime < cutoffTime) {
        this.sessionMetrics.delete(sessionId);
        await this.storage.delete(`compaction_${sessionId}`);
      }
    }
  }
}

interface SessionMetrics {
  compactionCount: number;
  totalTokensSaved: number;
  averageContextQuality: number;
  instructionsPreserved: number[];
  lastCompactionTime: number;
}

export { EnhancedCompactionHook, CompactionConfig, SessionStorage, SessionMetrics };