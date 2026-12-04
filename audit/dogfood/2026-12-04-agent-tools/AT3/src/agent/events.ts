export type ChatEvent =
  | { kind: 'user'; text: string; provider: 'claude' | 'openai' }
  | { kind: 'assistant'; text: string }
  | { kind: 'tool'; name: string; input: unknown; output: unknown }
  | { kind: 'error'; text: string }