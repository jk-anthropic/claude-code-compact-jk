/**
 * Enhanced Compaction System for Claude Code
 * Main entry point and exports
 */

export { IntelligentContextManager } from './intelligent-context-manager';
export { EnhancedCompactionHook } from './enhanced-compaction-hook';

import { IntelligentContextManager } from './intelligent-context-manager';
import { EnhancedCompactionHook } from './enhanced-compaction-hook';
import type { PreCompactHookInput, HookJSONOutput } from './sdk-types';

/**
 * Default hook implementation for Claude Code integration
 */
export async function enhancedPreCompactHook(
  input: PreCompactHookInput,
  toolUseID: string | undefined,
  options: { signal: AbortSignal }
): Promise<HookJSONOutput> {
  console.log('[Enhanced Compaction] Hook triggered:', {
    trigger: input.trigger,
    sessionId: input.session_id,
    customInstructions: input.custom_instructions
  });

  // Initialize storage adapter (you'll need to implement based on your storage solution)
  const storage = createStorageAdapter();

  // Create hook instance
  const hook = new EnhancedCompactionHook(
    {
      enableIntelligentContext: true,
      reservedContextRatio: 0.05,
      maxInstructionsToPreserve: 50,
      contextQualityThreshold: 0.7,
      autoCompactThreshold: 0.8,
      preserveToolCalls: true,
      preserveCodeEdits: true
    },
    storage
  );

  try {
    // Get current messages from transcript
    const messages = await getTranscriptMessages(input.transcript_path);

    // Handle pre-compact
    const result = await hook.handlePreCompact(input, messages);

    // Add telemetry
    logCompactionMetrics({
      trigger: input.trigger,
      sessionId: input.session_id,
      enhanced: result.metadata?.enhanced || false,
      quality: result.metadata?.contextQuality || 0,
      instructions: result.metadata?.instructionsPreserved || 0
    });

    return result;
  } catch (error) {
    console.error('[Enhanced Compaction] Hook error:', error);

    // Fallback to standard compaction
    return {
      continue: true,
      metadata: {
        enhanced: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    };
  }
}

/**
 * Storage adapter for session persistence
 */
function createStorageAdapter() {
  // Use file system for local development
  if (process.env.NODE_ENV === 'development') {
    return createFileSystemStorage();
  }

  // Use database for production
  return createDatabaseStorage();
}

function createFileSystemStorage() {
  const fs = require('fs').promises;
  const path = require('path');
  const storageDir = path.join(process.env.HOME || '', '.claude-code', 'compaction');

  return {
    async get(key: string): Promise<string | null> {
      try {
        const filePath = path.join(storageDir, `${key}.json`);
        const data = await fs.readFile(filePath, 'utf-8');
        return data;
      } catch {
        return null;
      }
    },

    async set(key: string, value: string): Promise<void> {
      const filePath = path.join(storageDir, `${key}.json`);
      await fs.mkdir(storageDir, { recursive: true });
      await fs.writeFile(filePath, value, 'utf-8');
    },

    async delete(key: string): Promise<void> {
      try {
        const filePath = path.join(storageDir, `${key}.json`);
        await fs.unlink(filePath);
      } catch {
        // Ignore if file doesn't exist
      }
    }
  };
}

function createDatabaseStorage() {
  // Implement your database storage adapter
  // This could use Redis, PostgreSQL, DynamoDB, etc.
  return {
    async get(key: string): Promise<string | null> {
      // Implementation depends on your database
      return null;
    },

    async set(key: string, value: string): Promise<void> {
      // Implementation depends on your database
    },

    async delete(key: string): Promise<void> {
      // Implementation depends on your database
    }
  };
}

/**
 * Get messages from transcript file
 */
async function getTranscriptMessages(transcriptPath: string): Promise<any[]> {
  const fs = require('fs').promises;

  try {
    const content = await fs.readFile(transcriptPath, 'utf-8');
    const transcript = JSON.parse(content);

    // Convert transcript format to our message format
    return transcript.messages || [];
  } catch (error) {
    console.error('[Enhanced Compaction] Failed to read transcript:', error);
    return [];
  }
}

/**
 * Log compaction metrics for monitoring
 */
function logCompactionMetrics(metrics: any): void {
  // In production, send to your metrics service
  console.log('[Enhanced Compaction] Metrics:', metrics);

  // Example: send to telemetry service
  if (typeof (globalThis as any).telemetry !== 'undefined') {
    (globalThis as any).telemetry.track('compaction', metrics);
  }
}

/**
 * Configuration interface for easy setup
 */
export interface EnhancedCompactionConfig {
  enabled: boolean;
  reservedContextRatio?: number;
  maxInstructionsToPreserve?: number;
  contextQualityThreshold?: number;
  autoCompactThreshold?: number;
  preserveToolCalls?: boolean;
  preserveCodeEdits?: boolean;
  storageType?: 'filesystem' | 'database' | 'memory';
  telemetryEnabled?: boolean;
}

/**
 * Setup function for easy integration
 */
export function setupEnhancedCompaction(config: EnhancedCompactionConfig): void {
  if (!config.enabled) {
    console.log('[Enhanced Compaction] Disabled');
    return;
  }

  console.log('[Enhanced Compaction] Setting up with config:', config);

  // Register the hook
  if (typeof (globalThis as any).registerHook !== 'undefined') {
    (globalThis as any).registerHook('PreCompact', enhancedPreCompactHook);
  }

  // Setup telemetry if enabled
  if (config.telemetryEnabled) {
    setupTelemetry();
  }

  console.log('[Enhanced Compaction] Setup complete');
}

function setupTelemetry(): void {
  // Setup your telemetry service
  console.log('[Enhanced Compaction] Telemetry enabled');
}

// Auto-setup if environment variable is set
if (process.env.CLAUDE_CODE_ENHANCED_COMPACTION === 'true') {
  setupEnhancedCompaction({
    enabled: true,
    reservedContextRatio: parseFloat(process.env.CLAUDE_CODE_RESERVED_CONTEXT || '0.05'),
    contextQualityThreshold: parseFloat(process.env.CLAUDE_CODE_CONTEXT_QUALITY || '0.7'),
    telemetryEnabled: process.env.CLAUDE_CODE_TELEMETRY === 'true'
  });
}