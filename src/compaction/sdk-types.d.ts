/**
 * SDK Type Definitions for Enhanced Compaction
 * Minimal types needed for the compaction system
 */

export interface PreCompactHookInput {
  hook_event_name: 'PreCompact';
  session_id: string;
  transcript_path: string;
  cwd: string;
  permission_mode?: string;
  trigger: 'manual' | 'auto';
  custom_instructions: string | null;
}

export interface HookJSONOutput {
  continue?: boolean;
  suppressOutput?: boolean;
  stopReason?: string;
  additionalMessages?: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
    metadata?: Record<string, any>;
  }>;
  metadata?: Record<string, any>;
}

export interface SDKMessage {
  type: 'user' | 'assistant' | 'system' | 'stream_event';
  subtype?: 'compact_boundary' | string;
  content?: string | Array<{
    type: string;
    text?: string;
    name?: string;
    input?: any;
    id?: string;
    tool_use_id?: string;
  }>;
  timestamp?: number;
  compact_metadata?: {
    trigger: 'manual' | 'auto';
    pre_tokens: number;
    enhanced?: boolean;
    quality?: number;
    preservedInstructions?: number;
    sessionContinuity?: string;
  };
}

export interface SDKCompactBoundaryMessage extends SDKMessage {
  type: 'system';
  subtype: 'compact_boundary';
  compact_metadata: {
    trigger: 'manual' | 'auto';
    pre_tokens: number;
    enhanced?: boolean;
    quality?: number;
    preservedInstructions?: number;
    sessionContinuity?: string;
  };
  timestamp: number;
}